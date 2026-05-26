import createDOMPurify from 'dompurify'
import express from 'express'
import { JSDOM } from 'jsdom'
import { marked } from 'marked'

import publicRoute from '../../middlewares/publicRoute.js'
import verifyAuth from '../../middlewares/verifyAuth.js'

const window = new JSDOM('').window
const DOMPurify = createDOMPurify(window)

const totals = (wishlist) => {
  let unpledged = 0
  let pledged = 0
  let active = 0
  let archived = 0
  wishlist.items.forEach((wishItem) => {
    if (wishItem.archived) {
      archived += 1
      return
    }
    active += 1
    if (wishItem.pledgedBy) pledged += 1
    else unpledged += 1
  })
  return { unpledged, pledged, active, archived }
}

export default function (db) {
  const router = express.Router()
  const wishlistManager = _CC.wishlistManager

  const wishlistUrl = (wishlist) =>
    `/wishlist/${wishlist.ownerUserId}/${wishlist.id}`

  async function getUserRows() {
    return (await db.allDocs({ include_docs: true })).rows.filter(
      (row) =>
        row.doc.type !== 'wishlist' && !row.doc._id?.startsWith('_design/'),
    )
  }

  async function redirectIfSingleUserMode(_req, res) {
    if (!global._CC.config.wishlist.singleList) return false
    const docs = await getUserRows()
    for (const row of docs) {
      if (row.doc.admin) {
        const defaultWishlistId = await wishlistManager.getDefaultWishlistId(
          row.doc._id,
        )
        res.redirect(`/wishlist/${row.doc._id}/${defaultWishlistId}`)
        return true
      }
    }
    return false
  }

  async function loadWishlist(req, res, next) {
    try {
      req.wishlist = await wishlistManager.get(
        req.params.user,
        req.params.wishlistId,
      )
      if (!wishlistManager.canViewDoc(req.wishlist.doc, req.user)) {
        throw new Error(_CC.lang('WISHLIST_FETCH_FAIL'))
      }
      next()
    } catch (error) {
      req.flash('error', `${error}`)
      res.redirect('/wishlist')
    }
  }

  function requireWishlistEdit(req, res, next) {
    if (!wishlistManager.canEditDoc(req.wishlist.doc, req.user)) {
      req.flash('error', _CC.lang('WISHLIST_EDIT_GUARD'))
      return res.redirect(wishlistUrl(req.wishlist.doc))
    }
    next()
  }

  router.get('/', publicRoute(), async (req, res) => {
    if (await redirectIfSingleUserMode(req, res)) return

    const users = await getUserRows()
    const visibleWishlists = await wishlistManager.listVisible(req.user)
    const wishlistsByOwner = new Map()
    for (const wishlist of visibleWishlists) {
      const ownerWishlists = wishlistsByOwner.get(wishlist.ownerUserId) ?? []
      ownerWishlists.push(wishlist)
      wishlistsByOwner.set(wishlist.ownerUserId, ownerWishlists)
    }

    res.render('wishlists', {
      title: _CC.lang('WISHLISTS_TITLE'),
      users,
      wishlistsByOwner,
      totals,
      canCreateWishlist: req.user._id !== '_CCUNKNOWN' && !req.user.pledgeOnly,
      createWishlistErrors: req.flash('createWishlistError'),
      createWishlistForm: {
        name: req.flash('createWishlistName')[0] ?? 'Wishlist',
        description: req.flash('createWishlistDescription')[0] ?? '',
        visibility: req.flash('createWishlistVisibility')[0] ?? 'public',
      },
    })
  })

  router.post('/:user/create', verifyAuth(), async (req, res) => {
    try {
      if (req.user._id !== req.params.user) {
        throw new Error(_CC.lang('WISHLIST_CREATE_GUARD'))
      }
      const wishlist = await wishlistManager.create({
        ownerUserId: req.user._id,
        name: req.body.name,
        description: req.body.description,
        visibility: req.body.visibility,
      })
      req.flash('success', _CC.lang('WISHLIST_CREATED'))
      return res.redirect(wishlistUrl(wishlist.doc))
    } catch (error) {
      req.flash('createWishlistError', `${error}`)
      req.flash('createWishlistName', req.body.name ?? '')
      req.flash('createWishlistDescription', req.body.description ?? '')
      req.flash('createWishlistVisibility', req.body.visibility ?? 'public')
      return res.redirect('/wishlist')
    }
  })

  router.get('/:user', publicRoute(), async (req, res) => {
    try {
      if (await redirectIfSingleUserMode(req, res)) return
      const defaultWishlistId = await wishlistManager.getDefaultWishlistId(
        req.params.user,
      )
      const wishlist = await wishlistManager.get(
        req.params.user,
        defaultWishlistId,
      )
      if (!wishlistManager.canViewDoc(wishlist.doc, req.user)) {
        throw new Error(_CC.lang('WISHLIST_FETCH_FAIL'))
      }
      res.redirect(wishlistUrl(wishlist.doc))
    } catch (error) {
      req.flash('error', `${error}`)
      res.redirect('/wishlist')
    }
  })

  router.get(
    '/:user/:wishlistId',
    publicRoute(),
    loadWishlist,
    async (req, res) => {
      const wishlist = req.wishlist
      const items = await wishlist.itemsVisibleToUser(req.user._id)
      const wishlistOwner = await db.get(req.params.user)
      const ownerName =
        `${wishlistOwner.displayName ?? ''}`.trim() || wishlistOwner._id
      const wishlistPageName = _CC.lang(
        'WISHLIST_PAGE_NAME',
        ownerName,
        wishlist.doc.name,
      )
      const ownerWishlists = await wishlistManager.listForOwner(
        req.params.user,
        {
          viewer: req.user,
          includeArchived: wishlistManager.canEditDoc(wishlist.doc, req.user),
        },
      )
      const activeDestinationWishlists = ownerWishlists.filter(
        (list) => !list.archivedAt && list.id !== wishlist.doc.id,
      )
      const moveDestinationWishlists = activeDestinationWishlists.filter(
        (list) =>
          items.some((item) => wishlist.canMoveItemToDoc(item, list, req.user)),
      )
      const movableItemIds = new Set(
        items
          .filter((item) =>
            moveDestinationWishlists.some((list) =>
              wishlist.canMoveItemToDoc(item, list, req.user),
            ),
          )
          .map((item) => item.id),
      )

      const compiledNotes = {}
      if (_CC.config.wishlist.note.markdown) {
        for (const item of items) {
          compiledNotes[item.id] = DOMPurify.sanitize(marked(item.note ?? ''))
        }
      }

      res.render('wishlist', {
        title: _CC.lang('WISHLIST_TITLE', wishlistPageName),
        name: wishlist.username,
        wishlistPageName,
        wishlist: wishlist.doc,
        wishlists: ownerWishlists,
        items,
        compiledNotes,
        sharedInfo: wishlistOwner.info ?? {},
        canEditWishlist: wishlistManager.canEditDoc(wishlist.doc, req.user),
        canSuggest: wishlistManager.canSuggestDoc(wishlist.doc, req.user),
        canManageWishlistItems:
          req.user._id === req.params.user ||
          (req.user.admin && _CC.config.adminCanEditAllWishlists),
        moveDestinationWishlists,
        movableItemIds,
      })
    },
  )

  router.post(
    '/:user/:wishlistId',
    publicRoute(),
    loadWishlist,
    async (req, res) => {
      try {
        if (!wishlistManager.canSuggestDoc(req.wishlist.doc, req.user)) {
          throw new Error(_CC.lang('WISHLIST_SUGGEST_GUARD'))
        }

        const { nonFatalErrors } = await req.wishlist.add({
          itemUrlOrName: req.body.itemUrlOrName,
          suggest: req.body.suggest,
          note: req.body.note,
          addedBy: req.user._id,
        })

        for (const error of nonFatalErrors) {
          req.flash('error', error)
        }

        req.flash(
          'success',
          req.user._id === req.params.user
            ? _CC.lang('WISHLIST_ADDED_ITEM_TO_OWN_WISHLIST')
            : _CC.lang('WISHLIST_PLEDGED_ITEM_FOR_USER', req.params.user),
        )
      } catch (error) {
        req.flash('error', `${error}`)
      }
      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/settings',
    verifyAuth(),
    loadWishlist,
    requireWishlistEdit,
    async (req, res) => {
      try {
        await req.wishlist.setSettings(req.body)
        req.flash('success', _CC.lang('WISHLIST_SETTINGS_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }
      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/archive-list',
    verifyAuth(),
    loadWishlist,
    requireWishlistEdit,
    async (req, res) => {
      try {
        await req.wishlist.archiveWishlist()
        req.flash('success', _CC.lang('WISHLIST_ARCHIVE_SUCCESS'))
        res.redirect('/wishlist')
      } catch (error) {
        req.flash('error', `${error}`)
        res.redirect(wishlistUrl(req.wishlist.doc))
      }
    },
  )

  router.post(
    '/:user/:wishlistId/restore-list',
    verifyAuth(),
    loadWishlist,
    requireWishlistEdit,
    async (req, res) => {
      try {
        await req.wishlist.restoreWishlist()
        req.flash('success', _CC.lang('WISHLIST_RESTORE_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }
      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/delete-list',
    verifyAuth(),
    loadWishlist,
    requireWishlistEdit,
    async (req, res) => {
      try {
        await req.wishlist.deleteWishlist()
        req.flash('success', _CC.lang('WISHLIST_DELETE_SUCCESS'))
        res.redirect(`/wishlist/${req.params.user}`)
      } catch (error) {
        req.flash('error', `${error}`)
        res.redirect(wishlistUrl(req.wishlist.doc))
      }
    },
  )

  router.post(
    '/:user/:wishlistId/pledge/:itemId',
    publicRoute(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.itemId)

        if (item.pledgedBy !== undefined) {
          throw new Error(_CC.lang('WISHLIST_PLEDGE_DUPLICATE'))
        }

        await req.wishlist.pledge(item.id, req.user._id)
      } catch (error) {
        req.flash('error', `${error}`)
      }

      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/unpledge/:itemId',
    publicRoute(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.itemId)

        const pledgedByUser = item.pledgedBy === req.user._id
        if (!pledgedByUser) {
          throw new Error(_CC.lang('WISHLIST_UNPLEDGE_GUARD'))
        }

        await req.wishlist.unpledge(item.id)

        req.flash('success', _CC.lang('WISHLIST_UNPLEDGE_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }

      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/remove/:itemId',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.itemId)

        const isOwnWishlist = req.user._id === req.wishlist.username
        const addedByUser = item.addedBy === req.user._id
        const isAdmin = req.user.admin && _CC.config.adminCanEditAllWishlists
        if (!isOwnWishlist && !addedByUser && !isAdmin) {
          throw new Error(_CC.lang('WISHLIST_REMOVE_GUARD'))
        }

        await req.wishlist.remove(item.id)

        req.flash('success', _CC.lang('WISHLIST_REMOVE_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }

      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/move/:direction/:itemId',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const isAdmin = req.user.admin && _CC.config.adminCanEditAllWishlists
        if (req.user._id !== req.params.user && !isAdmin) {
          throw new Error(_CC.lang('WISHLIST_MOVE_GUARD'))
        }

        if (req.params.direction === 'top') {
          await req.wishlist.moveTop(req.params.itemId)
        } else if (req.params.direction === 'bottom') {
          await req.wishlist.moveBottom(req.params.itemId)
        } else if (req.params.direction === 'up') {
          await req.wishlist.move(req.params.itemId, -1)
        } else if (req.params.direction === 'down') {
          await req.wishlist.move(req.params.itemId, 1)
        } else {
          throw new Error(_CC.lang('WISHLIST_MOVE_UNKNOWN_DIRECTION'))
        }

        req.flash('success', _CC.lang('WISHLIST_MOVE_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }

      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/move-to-list/:itemId',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const destinationDoc = await req.wishlist.moveItemToWishlist(
          req.params.itemId,
          req.body.destinationWishlistId,
          req.user,
        )

        req.flash(
          'success',
          _CC.lang('WISHLIST_MOVE_TO_LIST_SUCCESS', destinationDoc.name),
        )
        res.redirect(wishlistUrl(destinationDoc))
      } catch (error) {
        req.flash('error', `${error}`)
        res.redirect(wishlistUrl(req.wishlist.doc))
      }
    },
  )

  router.get(
    '/:user/:wishlistId/note/:id',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.id)
        res.render('note', { item, wishlist: req.wishlist.doc })
      } catch (error) {
        req.flash('error', `${error}`)
        res.redirect(wishlistUrl(req.wishlist.doc))
      }
    },
  )

  router.post(
    '/:user/:wishlistId/note/:id',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.id)

        const isOwnWishlist = req.user._id === req.params.user
        const addedByUser = req.user._id === item.addedBy
        const isAdmin = req.user.admin && _CC.config.adminCanEditAllWishlists
        if (!isOwnWishlist && !addedByUser && !isAdmin) {
          throw new Error(_CC.lang('NOTE_GUARD'))
        }

        await req.wishlist.setItemData(req.params.id, req.body)

        req.flash('success', _CC.lang('NOTE_SUCCESS'))
        res.redirect(wishlistUrl(req.wishlist.doc))
      } catch (error) {
        req.flash('error', `${error}`)
        res.redirect(
          `/wishlist/${req.params.user}/${req.params.wishlistId}/note/${req.params.id}`,
        )
      }
    },
  )

  router.post(
    '/:user/:wishlistId/refresh/:id',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.id)

        const isOwnWishlist = req.user._id === req.params.user
        const addedByUser = req.user._id === item.addedBy
        if (!isOwnWishlist && !addedByUser) {
          throw new Error(_CC.lang('WISHLIST_REFRESH_GUARD'))
        }

        await req.wishlist.refreshItemData(item.id)

        req.flash('success', _CC.lang('WISHLIST_REFRESH_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }

      res.redirect(
        `/wishlist/${req.params.user}/${req.params.wishlistId}/note/${req.params.id}`,
      )
    },
  )

  router.post(
    '/:user/:wishlistId/archive/:itemId',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.itemId)

        const isOwnWishlist = req.user._id === req.wishlist.username
        const addedByUser = item.addedBy === req.user._id
        const isAdmin = req.user.admin && _CC.config.adminCanEditAllWishlists
        if (!isOwnWishlist && !addedByUser && !isAdmin) {
          throw new Error(_CC.lang('WISHLIST_ARCHIVE_GUARD'))
        }

        await req.wishlist.archive(item.id)

        req.flash('success', _CC.lang('WISHLIST_ARCHIVE_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }

      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  router.post(
    '/:user/:wishlistId/restore/:itemId',
    verifyAuth(),
    loadWishlist,
    async (req, res) => {
      try {
        const item = await req.wishlist.get(req.params.itemId)

        const isOwnWishlist = req.user._id === req.wishlist.username
        const addedByUser = item.addedBy === req.user._id
        const isAdmin = req.user.admin && _CC.config.adminCanEditAllWishlists
        if (!isOwnWishlist && !addedByUser && !isAdmin) {
          throw new Error(_CC.lang('WISHLIST_RESTORE_GUARD'))
        }

        await req.wishlist.restore(item.id)

        req.flash('success', _CC.lang('WISHLIST_RESTORE_SUCCESS'))
      } catch (error) {
        req.flash('error', `${error}`)
      }

      res.redirect(wishlistUrl(req.wishlist.doc))
    },
  )

  return router
}
