import { createRequire } from 'module'
import fs from 'fs/promises'

const require = createRequire(import.meta.url)
const themesPath = require.resolve('bulmaswatch/api/themes.json')
const themesJson = JSON.parse(await fs.readFile(themesPath, 'utf-8'))

export const bulmaswatchThemes = themesJson.themes
  .map((theme) => {
    const key = theme.css.match(/\/([^/]+)\/bulmaswatch\.min\.css$/)?.[1]
    return {
      key,
      name: theme.name,
    }
  })
  .filter((theme) => theme.key)

export function isValidTheme(theme) {
  return bulmaswatchThemes.some(
    (availableTheme) => availableTheme.key === theme,
  )
}

export function resolveTheme(theme, fallback = 'light') {
  if (isValidTheme(theme)) return theme
  if (isValidTheme(fallback)) return fallback
  return 'default'
}
