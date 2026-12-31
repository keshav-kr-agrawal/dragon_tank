// Films the running product, one picture for every frame of the film.
//
//   python scripts/demo_backend.py replay      the real backend, answering from the recorded session
//   (cd ../frontend && npx next start)         the real website
//   node scripts/capture-demo.mjs [clip ...]   pictures in public/captures, positions in src/data/captures.json
//
// The page's clock is held and moved by exactly 1/30 s between two pictures, so typing, streaming replies and
// animations are smooth however slow the computer is. Nothing on the page is drawn by this script. One thing is
// changed: the app's Dragons carry the names of real investors. The film does not put words in the mouths of real
// people, so their names read "Profit Dragon" and so on. REAL_NAMES=1 leaves them as they are.
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')

const ROOT = path.resolve(import.meta.dirname, '..')
const DATA = path.join(ROOT, 'src/data')
const SITE = process.env.SITE ?? 'http://localhost:3000'
const VIEW = { width: 1440, height: 810 }
const SCALE = Number(process.env.SCALE ?? 3)
const wanted = process.argv.slice(2)
const steps = JSON.parse(readFileSync(path.join(DATA, 'demo-pitch.json'))).steps
const says = steps.filter((s) => s.do === 'say').map((s) => s.text)
const NAMES = {
  'Ashneer Grover': 'Profit Dragon', 'Aman Gupta': 'Customers Dragon', 'Peyush Bansal': 'Technology Dragon',
  'Namita Thapar': 'Operations Dragon', 'Anupam Mittal': 'Market Dragon', 'Vineeta Singh': 'Repeat sales Dragon'
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: SCALE })
page.on('pageerror', (e) => console.log('page error:', e.message))
await page.clock.install({ time: new Date('2027-01-04T10:00:00') })

await page.addInitScript(([names, swap]) => {
  // Glide instead of jump, on the page's own clock
  const glide = (node, top) => {
    const from = node.scrollTop, start = performance.now(), id = (node.__glide = (node.__glide ?? 0) + 1)
    const go = () => {
      if (node.__glide !== id) return
      const p = Math.min(1, (performance.now() - start) / 520), e = 1 - (1 - p) ** 3
      node.scrollTop = from + (top - from) * e
      if (p < 1) requestAnimationFrame(go)
    }
    go()
  }
  Element.prototype.scrollTo = function (o) { glide(this, typeof o === 'object' ? o.top ?? this.scrollTop : arguments[1]) }

  window.__changes = 1
  const short = Object.fromEntries(Object.entries(names).map(([n, role]) => [n.split(' ')[0], role]))
  const rename = (node) => {
    let text = node.nodeValue
    // The narrow row on top already says what each Dragon tests, on its second line
    if (node.parentElement?.closest('.truncate') && (text in names || text in short)) return void (node.nodeValue = 'Dragon')
    for (const map of [names, short]) for (const [from, to] of Object.entries(map)) text = text.replaceAll(from, to)
    if (text !== node.nodeValue) node.nodeValue = text
  }
  const walk = (node) => {
    if (node.nodeType === 3) return rename(node)
    const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) rename(texts.currentNode)
  }
  new MutationObserver((list) => {
    window.__changes++
    if (window.__swap) for (const m of list) m.type === 'characterData' ? rename(m.target) : m.addedNodes.forEach(walk)
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
  for (const kind of ['input', 'scroll', 'focus', 'mouseover', 'mouseout']) document.addEventListener(kind, () => window.__changes++, true)

  // Only once React has taken over the page, so the names it finds are the ones it wrote
  window.__rename = () => { window.__swap = swap; if (swap) walk(document.body) }

  // CSS animations follow the same clock
  window.__step = (ms) => {
    let moving = false
    for (const a of document.getAnimations()) {
      if (a.__t === undefined) { a.pause(); a.__t = 0 }
      a.__t += ms
      const { endTime, iterations } = a.effect.getComputedTiming()
      if (a.__t >= endTime) { try { a.finish() } catch { /* endless */ } moving = true; continue }
      a.currentTime = a.__t
      if (iterations !== Infinity || a.animationName !== 'blink') moving = true
    }
    const eyes = [...document.querySelectorAll('.dragon-eye')].map((e) => getComputedStyle(e).transform).join()
    const changed = moving || window.__changes > 0 || eyes !== window.__eyes
    window.__eyes = eyes
    window.__changes = 0
    return changed
  }
}, [NAMES, process.env.REAL_NAMES !== '1'])

// Answers wait at the door until the film has shown the Dragons thinking
let hold = null
let answered = false
await page.route('**/api/{pitch,explain,numbers}', async (route) => {
  answered = false
  const response = await route.fetch({ timeout: 1500000 })
  if (hold) await hold.promise
  await route.fulfill({ response })
  answered = true
})
const holdAnswers = () => { let open; const promise = new Promise((r) => (open = r)); hold = { promise, open } }
const letGo = async () => {
  const open = hold.open
  hold = null
  open()
  for (let i = 0; i < 6000 && !answered; i++) await new Promise((r) => setTimeout(r, 25))
  await page.evaluate(() => new Promise((r) => setTimeout.call?.(window, r, 0) ?? r())).catch(() => {})
}

const out = existsSync(path.join(DATA, 'captures.json')) ? JSON.parse(readFileSync(path.join(DATA, 'captures.json'))) : { clips: {} }
Object.assign(out, { viewport: VIEW, scale: SCALE })
let clip = null
const left = new Set(wanted)
const start = (name) => {
  const keep = !wanted.length || wanted.includes(name)
  clip = { name, frames: [], boxes: {}, marks: {}, count: 0, last: null, keep, dir: path.join(ROOT, 'public/captures', name) }
  if (keep) { rmSync(clip.dir, { recursive: true, force: true }); mkdirSync(clip.dir, { recursive: true }) }
}
const mark = (name) => (clip.marks[name] = clip.frames.length)
const box = async (name, target) => {
  const b = await (typeof target === 'string' ? page.locator(target).first() : target).boundingBox()
  if (b) clip.boxes[name] = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
  else console.log('no box for', name)
}
const roll = async (n, each) => {
  for (let i = 0; i < n; i++) {
    if (each) await each(i)
    await page.clock.runFor(33)
    const changed = await page.evaluate(() => window.__step(33.33))
    if (clip.keep && (changed || clip.count === 0)) {
      const picture = await page.screenshot({ type: 'jpeg', quality: 90, animations: 'allow', caret: 'initial' })
      const hash = createHash('md5').update(picture).digest('hex')
      if (hash !== clip.last) { writeFileSync(path.join(clip.dir, `${String(clip.count++).padStart(4, '0')}.jpg`), picture); clip.last = hash }
    }
    clip.frames.push(Math.max(0, clip.count - 1))
  }
}
const end = () => {
  if (clip.keep) {
    // Another run may film other clips at the same time
    if (existsSync(path.join(DATA, 'captures.json'))) out.clips = JSON.parse(readFileSync(path.join(DATA, 'captures.json'))).clips
    out.clips[clip.name] = { frames: clip.frames, boxes: clip.boxes, marks: clip.marks }
    writeFileSync(path.join(DATA, 'captures.json'), JSON.stringify(out))
  }
  console.log(clip.name, clip.frames.length, 'frames', clip.count, 'pictures', JSON.stringify(clip.marks))
  // Nothing after the last wanted clip has to be played
  if (clip.keep) left.delete(clip.name)
  if (wanted.length && left.size === 0) process.exit()
}
const input = page.getByLabel('Your pitch or answer')
const type = async (text, frames) => {
  await input.focus()
  await roll(frames, async (i) => {
    const part = text.slice(Math.floor((i / frames) * text.length), Math.floor(((i + 1) / frames) * text.length))
    if (part) await page.keyboard.insertText(part)
  })
}
const untilStill = async (most = 400) => {
  // Until a reply has finished appearing
  let same = 0, before = ''
  for (let i = 0; i < most && same < 8; i++) {
    await roll(1)
    const now = await page.evaluate(() => document.querySelector('main')?.innerText.length + ':' + [...document.querySelectorAll('.overflow-y-auto')].map((e) => Math.round(e.scrollTop)))
    same = now === before ? same + 1 : 0
    before = now
  }
}
const calm = async () => { await page.waitForTimeout(400); await page.evaluate(() => window.__rename()); await page.clock.runFor(1500); await page.evaluate(() => window.__step(1500)); await page.waitForTimeout(300) }

// ------------------------------------------------------------ the session
await page.goto(SITE); await page.evaluate(() => document.fonts.ready); await calm()
start('home'); await roll(1); await box('title', 'h1'); end()

await page.goto(`${SITE}/?view=pitch`); await page.evaluate(() => document.fonts.ready); await calm()
start('pitch')
await roll(6)
await box('input', input)
await type(says[0], 112)
await box('inputFull', input); await box('send', page.getByLabel('Send'))
await roll(12); mark('sent')
holdAnswers()
await page.getByLabel('Send').click()
await roll(26); await letGo(); mark('reply')
await untilStill(); mark('done')
await roll(20)
await box('reply', page.locator('[data-message]').last()); await box('score', '[data-stage-thing="Score tab"]')
end()

start('term')
const term = page.locator('[data-message]').last().getByText(steps.find((s) => s.do === 'explain').term, { exact: false }).last()
const word = page.locator('[data-message] button', { hasText: new RegExp(`^${steps.find((s) => s.do === 'explain').term}$`, 'i') }).first()
await box('term', (await word.count()) ? word : term)
await roll(10); mark('tap')
holdAnswers()
await ((await word.count()) ? word : term).click()
await roll(10); await letGo(); mark('note')
await roll(60)
await box('notebook', 'aside[aria-label="Notebook"]')
end()

start('proof')
await box('scoreBefore', '[data-stage-thing="Score tab"]')
await type(says[1], 84)
await roll(8); mark('sent')
holdAnswers()
await page.getByLabel('Send').click()
await roll(22); await letGo(); mark('reply')
await untilStill(); mark('done')
await box('score', '[data-stage-thing="Score tab"]')
await box('reply', page.locator('[data-message]').last())
await roll(8); mark('scoreTab')
await box('scoreUp', page.getByText('Score up').first())
await box('question', page.locator('[data-message]').last().locator('p', { hasText: '?' }).last())
await page.locator('[data-stage-thing="Score tab"]').first().click()
await roll(60)
await box('notebook', 'aside[aria-label="Notebook"]')
end()

await page.locator('#tab-numbers').click(); await calm()
start('numbers')
await roll(8)
for (const n of ['Contribution', 'Margin', 'Monthly', 'Break-even', 'Ingredients', 'Price']) await box(n, `aside [data-stage-thing="${n}"]`).catch(() => {})
await box('notebook', 'aside[aria-label="Notebook"]')
const edit = async (label, value, button, name) => {
  await page.locator(`aside [data-stage-thing="${label}"]`).click(); mark(`${name}Open`)
  await roll(6)
  const field = page.locator('aside form input')
  await box(`${name}Field`, field)
  await page.keyboard.press('Control+A'); await page.keyboard.press('Delete')
  for (const digit of String(value)) { await page.keyboard.type(digit); await roll(4) }
  const submit = page.locator('aside form').getByRole('button', { name: button })
  await box(`${name}Try`, submit)
  await roll(8); mark(name)
  holdAnswers(); await submit.click(); await roll(3); await letGo(); mark(`${name}Done`)
  await roll(30)
}
await edit('Ingredients', 72, 'Try as a what-if', 'costs')
for (const n of ['What-if', 'Contribution', 'Margin', 'Monthly', 'Break-even']) await box(`${n} after`, `aside [data-stage-thing="${n}"]`)
const priceRow = await page.locator('aside [data-stage-thing]').evaluateAll((all) => all.map((e) => e.getAttribute('data-stage-thing')))
await box('priceRow', `aside [data-stage-thing="${priceRow.find((n) => /price/i.test(n))}"]`)
await edit(priceRow.find((n) => /price/i.test(n)), 130, 'Change the what-if', 'price')
await box('keep', page.getByRole('button', { name: 'Keep it as my plan' }))
mark('keep'); holdAnswers(); await page.getByRole('button', { name: 'Keep it as my plan' }).click(); await roll(3); await letGo(); mark('kept')
await roll(30)
end()

start('verdict')
await box('button', page.getByRole('button', { name: 'Final verdict' }))
await roll(6); mark('asked')
holdAnswers(); await page.getByRole('button', { name: 'Final verdict' }).click(); await roll(16); await letGo(); mark('votes')
await roll(290); mark('score')
await box('card', page.locator('[data-score-card]').last())
await roll(30)
end()

await page.locator('#tab-plan').click(); await calm()
start('todo'); await roll(2); await box('notebook', 'aside[aria-label="Notebook"]'); end()
await browser.close()
