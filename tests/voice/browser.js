/*
 * Holds whole calls in a real browser with a pretend microphone, against bridge.py. It proves the page, the server and
 * the worker together. It does not prove anything about Voqalize's own speech or network: that needs a live call.
 *
 *   node tests/voice/browser.js desktop | phone | trouble | off      (off: the site built without voice)
 *
 * SITE (http://localhost:3000) and BRIDGE (http://localhost:8000) can be changed. How to start them: docs/voqalize.md
 */
const { chromium, devices } = require('playwright')
const SITE = process.env.SITE ?? 'http://localhost:3000'
const BRIDGE = (process.env.BRIDGE ?? 'http://localhost:8000') + '/fake/ctl/'
const LUNCH = 'We sell lunch for 100 rupees. Ingredients cost 65, delivery costs 40, and there are no other costs. We sell 10,000 lunches a month.'

let failed = 0
const ok = (good, what) => (console.log(good ? 'ok  ' : 'FAIL', what), good || failed++)
const post = (path, body = {}) => fetch(BRIDGE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const say = (text) => post('say', { text })
const state = () => fetch(BRIDGE + 'state').then((r) => r.json())
const results = async () => (await state()).screen.filter((e) => e.event === 'stage_result').map((e) => e.payload)

async function open(browser, options = {}) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.problems = []
  page.lines = []
  page.requests = []
  page.on('pageerror', (e) => page.problems.push(e.message))
  page.on('console', (m) => page.lines.push(m.text()))
  page.on('request', (r) => page.requests.push(r.url()))
  await page.addInitScript(() => {
    window.tracks = []
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (wish) => {
      const stream = await real(wish)
      window.tracks.push(...stream.getTracks())
      return stream
    }
  })
  await page.goto(`${SITE}/?view=pitch`)
  page.box = page.getByLabel('Your pitch or answer')
  page.end = page.getByRole('button', { name: 'End', exact: true })
  page.number = (name) => page.locator(`aside [data-stage-thing="${name}"]`)
  page.released = () => page.evaluate(() => window.tracks.every((t) => t.readyState === 'ended'))
  return page
}
const choose = (page) => page.getByText('Pitch out loud to Mira').click()
const greeted = async (page) => {
  await page.getByText('Tell me what you sell').first().waitFor()
  await page.waitForTimeout(900)
}
const start = async (page) => {
  await choose(page)
  await page.getByText('Start the call').click()
  await greeted(page)
}

const suites = {
  async desktop(browser) {
    const page = await open(browser, { viewport: { width: 1366, height: 768 } })
    const before = (await state()).connects
    await choose(page)
    await page.getByText('Start the call').waitFor()
    ok((await state()).connects === before && (await page.evaluate(() => window.tracks.length)) === 0, 'nothing is asked or sent before Start')
    await page.getByText('Start the call').dblclick()
    await greeted(page)
    ok((await state()).connects === before + 1, 'a double click starts one call')

    // Ten turns: is every number right, does every action land on the page, how long until Mira speaks?
    const turns = [[LUNCH, '−₹5'], ['Change delivery to 25 rupees.', '₹10'], ['What if ingredients go up 20 percent?', '−₹3'],
      ['Raise the price to 110 in that scenario.', '₹7'], ['Discard this scenario.', '₹10'], ['Change ingredients to 60 rupees.', '₹15'],
      ['Change delivery to 30 rupees.', '₹10'], ['Undo that.', '₹15'], ['What if the price is 90 rupees?', '₹5'], ['Keep this scenario as my plan.', '₹5']]
    const waits = []
    let right = 0
    for (const [words, expected] of turns) {
      await page.evaluate(() => {
        const bar = document.querySelector('[aria-label="Voice call with Mira"]')
        window.silent = window.spoke = 0
        window.watching?.disconnect()
        window.watching = new MutationObserver(() => {
          if (!window.silent && bar.innerText.includes('Thinking')) window.silent = performance.now()
          if (window.silent && !window.spoke && bar.innerText.includes('Speaking')) window.spoke = performance.now()
        })
        window.watching.observe(bar, { subtree: true, childList: true, characterData: true })
      })
      await say(words)
      await page.waitForTimeout(1200)
      const wait = await page.evaluate(() => window.spoke - window.silent)
      if (wait > 0) waits.push(wait)
      const shown = (await page.number('Contribution').innerText()).split('\n').find((line) => line.includes('₹'))
      if (shown === expected) right++
      else console.log(`     ${words} shows ${shown}, not ${expected}`)
    }
    const actions = await results()
    waits.sort((a, b) => a - b)
    console.log(`     ${right}/10 numbers right, ${actions.filter((a) => a.outcome === 'applied').length}/${actions.length} screen actions applied, ` +
      `median ${Math.round(waits[waits.length >> 1])} ms from the last word to Mira speaking (${waits.length} timed; the stand-in AI takes 300 ms)`)
    ok(right === 10 && actions.length >= 10 && actions.every((a) => a.outcome === 'applied'), 'ten turns: numbers and screen agree')
    ok((await page.locator('[data-message]').count()) === 21, 'one reply for each turn, nothing twice')

    await page.box.fill('What if ingredients go up 20 percent?')
    await page.keyboard.press('Enter')
    await page.number('What-if').waitFor()
    ok((await page.number('Contribution').innerText()).includes('saved plan: ₹5'), 'typed words count as a turn of the call; what-if beside the saved plan')
    await say('Discard this scenario.')
    await say('I want 20 lakh rupees for 10 percent')
    const offer = page.getByLabel('Practice offer')
    await offer.waitFor()
    ok((await offer.innerText()).includes('Fictional'), 'practice offer, marked as fictional')
    await offer.getByText('Decline').click()
    await offer.waitFor({ state: 'detached' })
    await say('Show me the report')
    await page.getByText('How your plan changed').waitFor()
    ok(true, 'the report opens by voice')

    await page.getByRole('button', { name: 'Mute', exact: true }).click()
    ok(await page.evaluate(() => window.tracks.every((t) => !t.enabled || t.readyState === 'ended')), 'muted: the microphone sends nothing')
    await page.end.click()
    await page.waitForTimeout(1200)
    ok((await page.released()) && (await state()).hung, 'End releases the microphone and hangs up')
    await page.box.fill('Change delivery to 20 rupees')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1500)
    await page.getByRole('tab', { name: 'Numbers' }).click()
    ok((await page.number('Contribution').innerText()).includes('₹10'), 'typing goes on with the numbers of the call')
    ok(!page.lines.some((l) => /rupees|Bearer|sk_/.test(l)), 'nothing of the call in the browser console')
    ok(!page.problems.length, `no page errors ${page.problems}`)
  },

  async phone(browser) {
    const page = await open(browser, devices['Pixel 7'])
    const before = (await results()).length
    await start(page)
    await post('set', { delay: 1.2 })
    const lunch = say(LUNCH)
    await page.getByText('You lose 5 rupees').first().waitFor()
    await page.waitForTimeout(700)
    ok((await page.locator('[aria-label="Voice call with Mira"] [role=status]').innerText()).includes('Thinking'), 'the sums come first, and the page says that Mira is still thinking')
    await lunch
    await post('set', { delay: 0.3 })
    const strip = page.getByRole('button', { name: 'Open your numbers' })
    ok((await strip.innerText()).includes('−₹5'), 'the numbers are above the conversation')
    await say('What if ingredients go up 20 percent?')
    await page.waitForTimeout(1200)
    ok((await strip.innerText()).includes('What-if'), 'the what-if is marked')
    await say('Show me the report')
    await page.waitForTimeout(1200)
    const { x, y, width, height } = await page.end.boundingBox()
    ok(await page.evaluate(([a, b]) => document.elementFromPoint(a, b)?.closest('button')?.innerText.includes('End'), [x + width / 2, y + height / 2]), 'End can be pressed while the report is open')
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing sticks out')
    ok((await results()).slice(before).every((r) => r.outcome === 'applied'), 'all screen actions applied')

    await post('drop')
    await page.getByText('Reconnecting…').waitFor()
    await page.waitForFunction(() => !document.body.innerText.includes('Reconnecting…'))
    await page.waitForTimeout(500)
    await say('Change delivery to 25 rupees')
    ok((await state()).back === 1, 'a dropped line comes back and the call goes on')
    await say('Goodbye')
    await page.getByText('The call has ended. You can go on by typing.').waitFor()
    await page.waitForTimeout(300)
    ok(await page.released(), 'Mira hangs up after goodbye, microphone released')
    ok(!page.problems.length, `no page errors ${page.problems}`)
    await page.context().close()

    const other = await open(browser)
    await start(other)
    await post('drop', { gone: true })
    await other.locator('main').getByText(/The call has ended|The connection was lost/).waitFor({ timeout: 40000 })
    await other.waitForTimeout(300)
    ok(await other.released(), 'a line that stays dead: the page says so, microphone released')
  },

  async trouble(browser) {
    let page = await open(browser, { viewport: { width: 1280, height: 800 } })
    await start(page)
    await post('set', { delay: 2.5 })
    void say(LUNCH).catch(() => {})
    await page.waitForTimeout(900)
    await page.getByRole('button', { name: /Start a new pitch/ }).click()
    await page.getByText('They’re listening').waitFor()
    await page.waitForTimeout(3500)
    ok((await page.locator('[data-message]').count()) === 0 && (await page.released()) && (await state()).hung, 'new pitch while Mira thinks: empty room, call over, no late answer')
    await post('set', { delay: 0.3 })
    await page.context().close()

    page = await open(browser)
    await post('set', { mode: 'slow' })
    await choose(page)
    await page.getByText('Start the call').click()
    await page.waitForTimeout(700)
    await page.end.click()
    await page.waitForTimeout(2600)
    ok((await page.released()) && (await page.getByLabel('Voice call with Mira').count()) === 0 && (await page.box.isVisible()), 'End while connecting: nothing stays open, typing is there')
    await page.context().close()

    for (const [mode, words] of [['credit', 'no credit left'], ['timeout', 'did not answer'], ['unreachable', 'could not be made']]) {
      page = await open(browser)
      await post('set', { mode })
      await choose(page)
      await page.getByText('Start the call').click()
      await page.locator('main [role=alert]', { hasText: words }).waitFor({ timeout: 35000 })
      await page.waitForTimeout(300)
      const released = await page.released()
      await post('set', { mode: 'ok' })
      await page.getByRole('button', { name: 'Try again' }).click()
      await greeted(page)
      ok(released, `${mode}: clear message, microphone released, Try again works`)
      await page.context().close()
    }

    page = await open(browser)
    const before = (await state()).connects
    await page.evaluate(() => (navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError') }))
    await choose(page)
    await page.getByText('Start the call').click()
    await page.locator('main [role=alert]', { hasText: 'The microphone is blocked' }).waitFor()
    ok((await state()).connects === before, 'microphone blocked: explained, and no call is started or paid for')
    await page.getByText('Keep typing').click()
    await page.box.fill(LUNCH)
    await page.keyboard.press('Enter')
    await page.getByText('You start at').waitFor()
    ok(true, 'and typing works')
  },

  async off(browser) {
    const page = await open(browser, { viewport: { width: 1366, height: 768 } })
    await page.getByText('They’re listening').waitFor()
    ok((await page.getByText('Mira').count()) === 0, 'no voice button')
    await page.box.fill(LUNCH)
    await page.keyboard.press('Enter')
    await page.getByText('You start at').waitFor()
    await page.waitForTimeout(300)
    ok((await page.number('Contribution').innerText()).includes('−₹5'), 'a typed pitch fills the numbers')
    await page.locator('aside').getByRole('button', { name: /^Delivery/ }).click()
    await page.locator('aside').getByRole('spinbutton').fill('25')
    await page.getByText('Try as a what-if').click()
    await page.getByText('Keep it as my plan').click()
    await page.waitForTimeout(500)
    ok((await page.number('Contribution').innerText()).includes('₹10'), 'what-if and keep work with the buttons')
    ok((await page.evaluate(() => window.tracks.length)) === 0 && !page.requests.some((u) => /voice|voqalize/.test(u)), 'no microphone, no voice request')
  }
}

;(async () => {
  const suite = suites[process.argv[2]]
  if (!suite) throw new Error(`Say which: ${Object.keys(suites).join(', ')}`)
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
  try {
    await suite(browser)
  } catch (e) {
    console.log('STOP', e.message.slice(0, 500))
    failed++
  }
  await browser.close()
  process.exit(failed ? 1 : 0)
})()
