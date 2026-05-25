import Wishlist from './wishlist/index.js'

import verifyAuth from '../../middlewares/verifyAuth.js'
import express from 'express'

export default function ({ db }) {
  const router = express.Router()

  router.use(verifyAuth())

  router.get('/', (_req, res) => {
    res.send({
      api: true,
    })
  })

  router.use('/wishlist', Wishlist())

  router.get('/users/search', async (req, res) => {
    const query = `${req.query.q ?? ''}`.trim().toLowerCase()
    if (query.length < 2) return res.send([])

    const rows = (await db.allDocs({ include_docs: true })).rows
    const seen = new Set()
    const results = rows
      .map((row) => row.doc)
      .filter(Boolean)
      .filter(
        (doc) => doc.type !== 'wishlist' && !doc._id?.startsWith('_design/'),
      )
      .map((doc) => ({
        username: doc._id,
        displayName: `${doc.displayName ?? ''}`.trim() || doc._id,
      }))
      .filter((user) => user.username && user.username !== req.user._id)
      .filter((user) => {
        const username = user.username
        const normalized = username.toLowerCase()
        if (seen.has(normalized)) return false
        seen.add(normalized)
        return normalized.includes(query)
      })
      .sort((a, b) => {
        const aLower = a.username.toLowerCase()
        const bLower = b.username.toLowerCase()
        if (aLower === query) return -1
        if (bLower === query) return 1
        if (aLower.startsWith(query) && !bLower.startsWith(query)) return -1
        if (bLower.startsWith(query) && !aLower.startsWith(query)) return 1
        return a.username.localeCompare(b.username)
      })
      .slice(0, 20)

    res.send(results)
  })

  return router
}
