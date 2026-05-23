import verifyAuth from '../../middlewares/verifyAuth.js'
import express from 'express'

export default function () {
  const router = express.Router()

  router.get('/', verifyAuth(), (_req, res) => res.render('logout'))
  router.post('/', (req, res) => {
    req.logout((error) => {
      if (error) {
        req.flash('error', `${error}`)
      }
      res.redirect('/')
    })
  })

  return router
}
