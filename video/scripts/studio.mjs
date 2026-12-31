// What every render script shares
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'

/** The Dragon drawings are imported from ../frontend, which must use this project's React */
export const webpackOverride = (config) => ({ ...config, resolve: { ...config.resolve, modules: [path.resolve('node_modules'), 'node_modules'] } })

/** A headless Chromium that is already installed (Playwright's), or undefined: then Remotion downloads its own */
const folder = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers'
const shell = existsSync(folder) ? readdirSync(folder).filter((n) => /^chromium_headless_shell-/.test(n)).sort().pop() : undefined
const found = shell && path.join(folder, shell, 'chrome-headless-shell-linux64', 'chrome-headless-shell')
export const browserExecutable = process.env.CHROME_PATH ?? (found && existsSync(found) ? found : undefined)
