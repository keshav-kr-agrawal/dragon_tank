// Pictures of single frames in one contact sheet, to look at the film without rendering it.
//   node scripts/stills.mjs <out folder> <composition> <scale> <frame,frame,...>
import { bundle } from '@remotion/bundler'
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { browserExecutable, webpackOverride } from './studio.mjs'

const [out, id, scale, list] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), webpackOverride, symlinkPublicDir: true })
const options = { chromiumOptions: { gl: 'swangle' }, browserExecutable, logLevel: 'error', timeoutInMilliseconds: 120000 }
const browser = await openBrowser('chrome', options)
const composition = await selectComposition({ serveUrl, id, puppeteerInstance: browser, ...options })
const files = []
for (const frame of list.split(',').map(Number)) {
  const started = Date.now()
  const output = path.join(out, `${id}-${String(frame).padStart(4, '0')}.jpg`)
  await renderStill({ composition, serveUrl, output, frame, scale: Number(scale), imageFormat: 'jpeg', jpegQuality: 90, overwrite: true, puppeteerInstance: browser, inputProps: composition.props, ...options })
  files.push(output)
  console.log(frame, Date.now() - started, 'ms')
}
await browser.close({ silent: true })
const columns = Math.min(3, files.length)
execFileSync('ffmpeg', ['-y', '-v', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex',
  files.map((_, i) => `[${i}]scale=640:-1[a${i}]`).join(';') + ';' + files.map((_, i) => `[a${i}]`).join('') + (files.length > 1 ? `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % columns) * 644}_${Math.floor(i / columns) * 364}`).join('|')}:fill=black` : 'null'),
  '-frames:v', '1', '-q:v', '3', path.join(out, 'sheet.jpg')])
