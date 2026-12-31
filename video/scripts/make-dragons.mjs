// Turns the app's own Dragon drawings (frontend/components/pitch/DragonFace.tsx) into maps for the 3D boardroom.
// Each drawn shape is rasterised in paint order; sculpt-dragons.py swells every shape into one skin.
//   node scripts/make-dragons.mjs <work folder>
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const out = path.resolve(process.argv[2] ?? 'work/dragons')
mkdirSync(out, { recursive: true })
const root = path.resolve(import.meta.dirname, '..')
const bundle = await build({
  stdin: {
    contents: `
      import React from 'react'
      import { renderToStaticMarkup } from 'react-dom/server'
      import DragonFace from '../frontend/components/pitch/DragonFace'
      window.face = (id, mood) => renderToStaticMarkup(<DragonFace id={id} mood={mood} size={120} />)`,
    resolveDir: root, loader: 'tsx'
  },
  bundle: true, write: false, format: 'iife', jsx: 'automatic', nodePaths: [path.join(root, 'node_modules')], define: { 'process.env.NODE_ENV': '"production"' }
})

const SIZE = 1024
const IDS = ['roaster', 'marketing', 'tech', 'operator', 'strategist', 'd2c']
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 2 })
await page.setContent('<body style="margin:0;background:transparent"><div id="r"></div></body>')
await page.addScriptTag({ content: bundle.outputFiles[0].text })

const manifest = {}
for (const id of IDS) {
  for (const mood of ['hard', 'pleased']) {
    // Every drawable shape on its own, with the transforms of its groups
    const shapes = await page.evaluate(([id, mood]) => {
      document.querySelector('#r').innerHTML = window.face(id, mood)
      const svg = document.querySelector('svg')
      return [...svg.querySelectorAll('path,ellipse,circle,rect')].map((el) => {
        let node = el.cloneNode(true), eye = false
        for (let p = el.parentNode; p !== svg; p = p.parentNode) {
          if (p.classList.contains('dragon-eye')) eye = true
          const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
          for (const a of p.attributes) if (a.name !== 'class') g.setAttribute(a.name, a.value)
          g.append(node)
          node = g
        }
        return { markup: node.outerHTML, eye, fill: el.getAttribute('fill') ?? el.parentNode.getAttribute('fill'), stroke: el.getAttribute('stroke') ?? el.parentNode.getAttribute('stroke'), d: el.getAttribute('d') ?? el.tagName }
      })
    }, [id, mood])
    const list = []
    for (const [i, s] of shapes.entries()) {
      // The canvas is wider than the drawing, so horns and fins keep a margin
      await page.evaluate(([m, S]) => (document.querySelector('#r').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 128 128" width="${S}" height="${S}" style="display:block">${m}</svg>`), [s.markup, SIZE])
      const file = `${id}-${mood}-${String(i).padStart(2, '0')}.png`
      await page.screenshot({ path: path.join(out, file), omitBackground: true })
      list.push({ file, eye: s.eye, fill: s.fill, stroke: s.stroke, d: s.d })
    }
    manifest[`${id}-${mood}`] = list
  }
}
// The suit is drawn for the film. The app shows faces only.
const mirror = (d) => `<g transform="matrix(-1 0 0 1 120 0)"><path d="${d}" fill="#fff"/></g>`
const LAPEL = 'M75 101 L99 119 L90 139 L98 146 L61 214 L60 176 Z'
const COLLAR = 'M74 98 L82 112 L70 134 L60 118 Z'
const suit = {
  cloth: '<path d="M60 96 C80 96 84 112 102 118 C134 127 154 134 160 162 L170 236 L-50 236 L-40 162 C-34 134 -14 127 18 118 C36 112 40 96 60 96 Z" fill="#fff"/>',
  shirt: '<path d="M42 100 L78 100 L60 186 Z" fill="#fff"/>',
  collarRight: `<path d="${COLLAR}" fill="#fff"/>`, collarLeft: mirror(COLLAR),
  lapelRight: `<path d="${LAPEL}" fill="#fff"/>`, lapelLeft: mirror(LAPEL)
}
for (const [name, m] of Object.entries(suit)) {
  await page.evaluate(([m, S]) => (document.querySelector('#r').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 80 240 240" width="${S}" height="${S}" style="display:block">${m}</svg>`), [m, SIZE])
  await page.screenshot({ path: path.join(out, `suit-${name}.png`), omitBackground: true })
}
writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1))
await browser.close()
console.log(Object.entries(manifest).map(([k, v]) => `${k}: ${v.length}`).join('\n'))
