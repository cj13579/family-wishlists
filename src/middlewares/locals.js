import config from '../config/index.js'
import { bulmaswatchThemes, isValidTheme, resolveTheme } from '../themes.js'

export default function (req, res, next) {
  res.locals.config = config
  res.locals.req = req
  res.locals.lang = _CC.lang
  res.locals.bulmaswatchThemes = bulmaswatchThemes
  res.locals.selectedTheme = isValidTheme(req.user?.theme) ? req.user.theme : ''
  res.locals.currentTheme = resolveTheme(req.user?.theme, config.bulmaswatch)
  next()
}
