import verifyAuth from '../../middlewares/verifyAuth.js'
import express from 'express'
import { nanoid } from 'nanoid'

const SECRET_TOKEN_LENGTH = 32
const SECRET_TOKEN_LIFETIME =
  // One week, approximately. Doesn't need to be perfect.
  1000 * // milliseconds
  60 * // seconds
  60 * // minutes
  24 * // hours
  7 // days

export default function ({ db, ensurePfp }) {
  const router = express.Router()

  router.get('/', verifyAuth(), (req, res) => {
    if (!req.user.admin) return res.redirect('/')
    db.allDocs({ include_docs: true })
      .then((docs) => {
        const wishlistCounts = {}
        for (const row of docs.rows) {
          if (row.doc.type !== 'wishlist') continue
          wishlistCounts[row.doc.ownerUserId] ??= 0
          wishlistCounts[row.doc.ownerUserId] += row.doc.items.length
        }
        res.render('adminSettings', {
          title: _CC.lang('ADMIN_SETTINGS_HEADER'),
          users: docs.rows.filter((row) => isUserDoc(row.doc)),
          wishlistCounts,
        })
      })
      .catch((err) => {
        throw err
      })
  })

  router.post('/add', verifyAuth(), async (req, res) => {
    if (!req.user.admin) return res.redirect('/')

    const username = req.body.newUserUsername.trim()
    if (!username) {
      return db
        .allDocs({ include_docs: true })
        .then((docs) => {
          res.render('adminSettings', {
            add_user_error: _CC.lang(
              'ADMIN_SETTINGS_USERS_ADD_ERROR_USERNAME_EMPTY',
            ),
            title: _CC.lang('ADMIN_SETTINGS_HEADER'),
            users: docs.rows.filter((row) => isUserDoc(row.doc)),
            wishlistCounts: {},
          })
        })
        .catch((err) => {
          throw err
        })
    }

    const pledgeOnlyValue = req.body.newPledgeOnlyUser
    const pledgeOnly = pledgeOnlyValue === 'on'

    await db.put({
      _id: username,
      admin: false,
      wishlist: [],
      pledgeOnly: pledgeOnly,

      signupToken: nanoid(SECRET_TOKEN_LENGTH),
      expiry: new Date().getTime() + SECRET_TOKEN_LIFETIME,
    })

    await ensurePfp(username)
    await _CC.wishlistManager.create({
      ownerUserId: username,
      name: 'Wishlist',
    })
    res.redirect(`/admin-settings/edit/${req.body.newUserUsername.trim()}`)
  })

  router.get('/edit/:userToEdit', verifyAuth(), async (req, res) => {
    if (!req.user.admin) return res.redirect('/')
    const doc = await db.get(req.params.userToEdit)
    delete doc.password
    res.render('admin-user-edit', { user: doc })
  })

  router.post(
    '/edit/refresh-signup-token/:userToEdit',
    verifyAuth(),
    async (req, res) => {
      if (!req.user.admin) return res.redirect('/')
      const doc = await db.get(req.params.userToEdit)
      doc.signupToken = nanoid(SECRET_TOKEN_LENGTH)
      doc.expiry = new Date().getTime() + SECRET_TOKEN_LIFETIME
      await db.put(doc)
      return res.redirect(`/admin-settings/edit/${req.params.userToEdit}`)
    },
  )

  router.post('/edit/resetpw/:userToEdit', verifyAuth(), async (req, res) => {
    if (!req.user.admin) return res.redirect('/')
    const doc = await db.get(req.params.userToEdit)
    doc.pwToken = nanoid(SECRET_TOKEN_LENGTH)
    doc.pwExpiry = new Date().getTime() + SECRET_TOKEN_LIFETIME
    await db.put(doc)
    return res.redirect(`/admin-settings/edit/${req.params.userToEdit}`)
  })

  router.post(
    '/edit/cancelresetpw/:userToEdit',
    verifyAuth(),
    async (req, res) => {
      if (!req.user.admin) return res.redirect('/')
      const doc = await db.get(req.params.userToEdit)
      delete doc.pwToken
      delete doc.pwExpiry
      await db.put(doc)
      return res.redirect(`/admin-settings/edit/${req.params.userToEdit}`)
    },
  )

  router.post('/edit/rename/:userToRename', verifyAuth(), async (req, res) => {
    if (!req.user.admin && req.user._id !== req.params.userToRename)
      return res.redirect('/')
    if (!req.body.newUsername) {
      req.flash(
        'error',
        _CC.lang('ADMIN_SETTINGS_USERS_EDIT_NO_USERNAME_PROVIDED'),
      )
      return res.redirect(`/admin-settings/edit/${req.params.userToRename}`)
    }
    if (req.body.newUsername === req.params.userToRename) {
      req.flash('error', _CC.lang('ADMIN_SETTINGS_USERS_EDIT_SAME_NAME'))
      return res.redirect(`/admin-settings/edit/${req.params.userToRename}`)
    }

    const oldName = req.params.userToRename
    const newName = req.body.newUsername

    const userDoc = await db.get(oldName)
    userDoc._id = newName
    delete userDoc._rev
    try {
      await db.put(userDoc)
      try {
        const docsBulk = []
        const docs = (await db.allDocs({ include_docs: true })).rows
        for (const { doc } of docs) {
          if (doc.type === 'wishlist') {
            if (doc.ownerUserId === oldName) doc.ownerUserId = newName
            for (const item of doc.items) {
              if (item.pledgedBy === oldName) item.pledgedBy = newName
              if (item.addedBy === oldName) item.addedBy = newName
            }
            docsBulk.push(doc)
            continue
          }
          if (!isUserDoc(doc)) continue
          for (const item of doc.wishlist ?? []) {
            if (item.pledgedBy === oldName) item.pledgedBy = newName
            if (item.addedBy === oldName) item.addedBy = newName
          }
          docsBulk.push(doc)
        }

        await db.bulkDocs(docsBulk)
        await db.remove(await db.get(oldName))

        await _CC.wishlistManager.clearCache()

        req.flash('success', _CC.lang('ADMIN_SETTINGS_USERS_EDIT_RENAMED_USER'))
        return res.redirect(`/wishlist/${newName}`)
      } catch (error) {
        console.log(error, error.stack)
        await db.remove(await db.get(newName))
        throw error
      }
    } catch (error) {
      req.flash('error', error.message)
      return res.redirect(`/admin-settings/edit/${oldName}`)
    }
  })

  router.post(
    '/edit/display-name/:userToEdit',
    verifyAuth(),
    async (req, res) => {
      if (!req.user.admin) return res.redirect('/')
      const userDoc = await db.get(req.params.userToEdit)
      const displayName = `${req.body.displayName ?? ''}`.trim()
      if (displayName.length > 256) {
        req.flash('error', _CC.lang('ADMIN_USER_EDIT_DISPLAY_NAME_TOO_LONG'))
        return res.redirect(`/admin-settings/edit/${req.params.userToEdit}`)
      }
      userDoc.displayName = displayName
      await db.put(userDoc)
      req.flash('success', _CC.lang('ADMIN_USER_EDIT_DISPLAY_NAME_SUCCESS'))
      return res.redirect(`/admin-settings/edit/${req.params.userToEdit}`)
    },
  )

  router.post(
    '/edit/pledgeOnly/:userToChange',
    verifyAuth(),
    async (req, res) => {
      const newPledgeValue = req.body.editPledgeOnlyUser
      const newPledge = newPledgeValue === 'on'

      const userDoc = await db.get(req.params.userToChange)
      userDoc.pledgeOnly = newPledge
      try {
        await db.put(userDoc)
        await _CC.wishlistManager.clearCache()
        return res.redirect(`/admin-settings/edit/${req.params.userToChange}`)
      } catch (error) {
        req.flash('error', error.message)
        return res.redirect(`/admin-settings/edit/${req.params.userToChange}`)
      }
    },
  )

  router.post(
    '/edit/impersonate/:userToEdit',
    verifyAuth(),
    async (req, res) => {
      if (!req.user.admin) return res.redirect('/')
      const user = await db.get(req.params.userToEdit)
      req.login(user, (err) => {
        if (err) {
          req.flash('error', err.message)
          return res.redirect(`/admin-settings/edit/${req.params.userToEdit}`)
        }
        req.flash(
          'success',
          _CC.lang(
            'ADMIN_SETTINGS_USERS_EDIT_IMPERSONATE_SUCCESS',
            req.params.userToEdit,
          ),
        )
        res.redirect('/wishlist')
      })
    },
  )

  router.post(
    '/edit/promote/:userToPromote',
    verifyAuth(),
    async (req, res) => {
      if (!req.user.admin) return res.redirect('/')
      const user = await db.get(req.params.userToPromote)
      if (!user) {
        req.flash(
          'error',
          _CC.lang('ADMIN_SETTINGS_USERS_EDIT_PROMOTE_DEMOTE_NOT_FOUND'),
        )
        return res.redirect(`/admin-settings/edit/${req.params.userToPromote}`)
      }
      if (user.admin) {
        req.flash(
          'error',
          _CC.lang('ADMIN_SETTINGS_USERS_EDIT_PROMOTE_ALREADY_ADMIN'),
        )
        return res.redirect(`/admin-settings/edit/${req.params.userToPromote}`)
      }

      user.admin = true
      await db.put(user)

      req.flash(
        'success',
        _CC.lang('ADMIN_SETTINGS_USERS_EDIT_PROMOTE_SUCCESS', user._id),
      )
      return res.redirect(`/admin-settings/edit/${req.params.userToPromote}`)
    },
  )

  router.post('/edit/demote/:userToDemote', verifyAuth(), async (req, res) => {
    if (!req.user.admin) return res.redirect('/')
    if (req.user._id === req.params.userToDemote) {
      req.flash('error', _CC.lang('ADMIN_SETTINGS_USERS_EDIT_DEMOTE_SELF'))
      return res.redirect(`/admin-settings/edit/${req.params.userToDemote}`)
    }

    const user = await db.get(req.params.userToDemote)

    if (!user) {
      req.flash(
        'error',
        _CC.lang('ADMIN_SETTINGS_USERS_EDIT_PROMOTE_DEMOTE_NOT_FOUND'),
      )
      return res.redirect(`/admin-settings/edit/${req.params.userToDemote}`)
    }
    if (!user.admin) {
      req.flash('error', _CC.lang('ADMIN_SETTINGS_USERS_EDIT_DEMOTE_NOT_ADMIN'))
      return res.redirect(`/admin-settings/edit/${req.params.userToDemote}`)
    }

    user.admin = false
    await db.put(user)

    req.flash(
      'success',
      _CC.lang('ADMIN_SETTINGS_USERS_EDIT_DEMOTE_SUCCESS', user._id),
    )
    return res.redirect(`/admin-settings/edit/${req.params.userToDemote}`)
  })

  router.post('/edit/remove/:userToRemove', verifyAuth(), async (req, res) => {
    try {
      if (!req.user.admin) return res.redirect('/')

      const userToRemove = await db.get(req.params.userToRemove)
      if (userToRemove.admin) {
        req.flash(
          'error',
          _CC.lang('ADMIN_SETTINGS_USERS_EDIT_DELETE_FAIL_ADMIN'),
        )
        return res.redirect('/admin-settings')
      }
      const { rows } = await db.allDocs({ include_docs: true })
      const writes = []
      for (const { doc } of rows) {
        if (doc.type !== 'wishlist') continue
        if (doc.ownerUserId === userToRemove._id) {
          doc._deleted = true
          writes.push(doc)
          continue
        }
        let changed = false
        const originalLength = doc.items.length
        doc.items = doc.items.filter(
          (item) => item.addedBy !== userToRemove._id,
        )
        if (doc.items.length !== originalLength) changed = true
        for (const item of doc.items) {
          if (item.pledgedBy === userToRemove._id) {
            item.pledgedBy = undefined
            changed = true
          }
        }
        if (changed) writes.push(doc)
      }
      if (writes.length > 0) await db.bulkDocs(writes)
      await db.remove(userToRemove)
      await _CC.wishlistManager.clearCache()

      req.flash(
        'success',
        _CC.lang(
          'ADMIN_SETTINGS_USERS_EDIT_DELETE_SUCCESS',
          req.params.userToRemove,
        ),
      )
    } catch (error) {
      req.flash('error', `${error}`)
    }

    res.redirect('/admin-settings')
  })

  router.get('/clear-wishlists', verifyAuth(), async (req, res) => {
    if (!req.user.admin) return res.redirect('/')
    res.render('admin-clear-wishlists')
  })

  router.post('/clear-wishlists', verifyAuth(), async (req, res) => {
    if (!req.user.admin) return res.redirect('/')

    const docsBulk = []
    const { rows } = await db.allDocs({ include_docs: true })
    for (const { doc } of rows) {
      if (doc.type === 'wishlist') {
        doc.items = []
        docsBulk.push(doc)
      } else if (isUserDoc(doc)) {
        doc.wishlist = []
        docsBulk.push(doc)
      }
    }
    await db.bulkDocs(docsBulk)

    await _CC.wishlistManager.clearCache()

    req.flash('success', _CC.lang('ADMIN_SETTINGS_CLEARDB_SUCCESS'))
    res.redirect('/admin-settings')
  })

  return router
}

function isUserDoc(doc) {
  return doc.type !== 'wishlist' && !doc._id?.startsWith('_design/')
}
