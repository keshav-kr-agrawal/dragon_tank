// Renders single looks of the boardroom without Remotion, to judge light and framing quickly.
//   node scripts/preview-boardroom.mjs <out folder> <width> '<json: {name: partial shot}>'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import path from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
const root = path.resolve(import.meta.dirname, '..')
const [out, w = '1280', shots = '{"base":{}}'] = process.argv.slice(2)
const W = Number(w), H = Math.round((W * 9) / 16)
mkdirSync(out, { recursive: true })
const js = (await build({
  stdin: { contents: `import { Boardroom, BASE_SHOT } from './src/three/boardroom'
    const c = document.querySelector('canvas'); window.ready = (async () => { const b = new Boardroom(c, ${W}, ${H}); await b.load((p) => '/' + p); window.shoot = (s) => { const t = performance.now(); b.render({ ...BASE_SHOT, ...s }); const g = c.getContext('webgl2'); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t } })()`, resolveDir: root, loader: 'ts' },
  bundle: true, write: false, format: 'iife'
})).outputFiles[0].text
const server = http.createServer((q, r) => {
  if (q.url === '/') return r.setHeader('content-type', 'text/html'), r.end(`<body style="margin:0"><canvas width=${W} height=${H}></canvas><script>${js.replaceAll('</script', '<\\/script')}</script>`)
  const f = path.join(root, 'public', decodeURIComponent(q.url))
  existsSync(f) ? createReadStream(f).pipe(r) : (r.statusCode = 404, r.end())
}).listen(0)
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: W, height: H } })
page.on('console', (m) => console.log('page:', m.text().slice(0, 400)))
page.on('pageerror', (e) => console.log('error:', e.message))
await page.goto(`http://localhost:${server.address().port}/`)
await page.evaluate(() => window.ready)
for (const [name, shot] of Object.entries(JSON.parse(shots))) {
  const ms = await page.evaluate((s) => window.shoot(s), shot)
  const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.93))
  writeFileSync(path.join(out, `${name}.jpg`), Buffer.from(data.split(',')[1], 'base64'))
  console.log(name, Math.round(ms), 'ms')
}
await browser.close()
server.close()
