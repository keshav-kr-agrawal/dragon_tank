'use client'

import React, { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { ALL_DRAGON_PROFILES } from './dragonDialogues'
import DragonFace, { dragonSkin, Mood } from './pitch/DragonFace'
import { DRAGON_FOCUS, dragonById } from './pitch/dragons'
import ExplainableText from './pitch/ExplainableText'
import { deletePitch, listPitches, pitchName } from './pitch/storage'
import type { Session } from './pitch/types'

type EnterPitch = (options?: { id?: string; draft?: string }) => void

const rupees = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`
const count = (n: number) => n.toLocaleString('en-IN')

export default function HomePage({ onEnterPitch }: { onEnterPitch: EnterPitch }) {
  return (
    <div className="min-h-screen bg-white">
      <Hero onEnterPitch={onEnterPitch} />
      <main>
        <SavedPitches onEnterPitch={onEnterPitch} />
        <TryAWord />
        <Scoring />
        <Calculator onEnterPitch={onEnterPitch} />
        <Dragons />
        <section className="on-ink bg-ink px-5 py-20 text-center sm:py-24">
          <h2 className="mx-auto max-w-3xl font-display text-4xl font-extrabold leading-tight text-white sm:text-6xl">
            Better to hear it here than after a year of work.
          </h2>
          <button onClick={() => onEnterPitch()} className="btn-marigold mt-8 !px-7 !py-4 !text-lg">Pitch my project</button>
        </section>
      </main>
      <footer className="text-sm leading-relaxed text-ink/70">
        <p className="mx-auto max-w-6xl px-5 py-10">
          Dragon Tank is a learning tool for students. The Dragons are AI characters inspired by public business
          personalities. They are not the real people, who have not taken part in or approved this site, and no real
          investment is offered.
        </p>
      </footer>
    </div>
  )
}

// -----------------------------------------------------------------------------
// Hero: say something to the Dragons and watch their faces
// -----------------------------------------------------------------------------
const LINES: { say: string; mood: Mood; reply: string }[] = [
  { say: 'Everyone in India will use this!', mood: 'hard', reply: 'Name one who has paid you.' },
  { say: 'We interviewed 25 students.', mood: 'neutral', reply: 'Good start. Would any of them pay?' },
  { say: '40 people paid. 22 paid again.', mood: 'pleased', reply: 'Now we’re listening.' }
]

function Hero({ onEnterPitch }: { onEnterPitch: EnterPitch }) {
  const [said, setSaid] = useState(0)
  const line = LINES[said]
  return (
    <header className="overflow-hidden bg-marigold">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <p className="font-display text-2xl font-extrabold">Dragon Tank</p>
        <nav aria-label="Main" className="hidden gap-7 text-[15px] font-semibold md:flex">
          <a href="#scoring" className="hover:underline">Scoring</a>
          <a href="#calculator" className="hover:underline">Calculator</a>
          <a href="#dragons" className="hover:underline">The Dragons</a>
        </nav>
        <button onClick={() => onEnterPitch()} className="btn-ink !py-2.5">Start</button>
      </div>

      <div className="mx-auto max-w-6xl px-5 pt-8 text-center sm:pt-6">
        <h1 className="font-display text-[2.75rem] font-extrabold leading-[0.98] sm:text-6xl">
          Your friends say it’s a great idea. <span className="sm:block">Ask the Dragons.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed">
          Pitch your college project. Find out what’s weak, understand every word they say, and know what to test this
          week.
        </p>
        <button onClick={() => onEnterPitch()} className="btn-ink mt-5 !px-7 !py-3.5 !text-lg">Pitch my project</button>

        <div className="mt-7">
          <p className="text-[15px] font-semibold">Or warm up. Tell them:</p>
          <div role="group" aria-label="Say something to the Dragons" className="mt-3 flex flex-wrap justify-center gap-2">
            {LINES.map((l, i) => (
              <button
                key={l.say}
                aria-pressed={said === i}
                onClick={() => setSaid(i)}
                className={`rounded-full px-4 py-2.5 text-[15px] font-semibold transition-colors ${
                  said === i ? 'bg-ink text-white' : 'bg-white/60 hover:bg-white'
                }`}
              >
                “{l.say}”
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-4 inline-block rounded-2xl bg-white px-5 py-2.5 font-display text-xl font-bold sm:text-2xl">
            {line.reply}
          </p>
        </div>
      </div>

      {/* Six Dragons leaning over the edge of the table */}
      <div className="mx-auto mt-3 flex max-w-6xl justify-center px-2 sm:px-6">
        {ALL_DRAGON_PROFILES.map(({ id }, i) => (
          <div key={id} className={`relative w-1/6 ${i % 2 ? 'translate-y-[8%]' : ''}`}>
            <DragonFace id={id} mood={line.mood} size="100%" className="block scale-110" />
          </div>
        ))}
      </div>
      <div className="relative z-10 bg-ink">
        <div aria-hidden className="mx-auto flex max-w-6xl justify-center px-2 sm:px-6">
          {ALL_DRAGON_PROFILES.map(({ id }) => (
            <div key={id} className="flex w-1/6 justify-between px-[1%]">
              {[0, 1].map((hand) => (
                <span key={hand} className="flex -translate-y-1/3 gap-[2px]">
                  {[0, 1, 2].map((finger) => (
                    <span key={finger} className="h-4 w-[clamp(5px,0.9vw,13px)] rounded-full sm:h-8" style={{ background: dragonSkin(id) }} />
                  ))}
                </span>
              ))}
            </div>
          ))}
        </div>
        <ol className="mx-auto grid max-w-6xl gap-x-10 gap-y-7 px-5 pb-14 pt-8 text-base leading-relaxed text-lilac sm:grid-cols-3 sm:pb-16">
          <li><strong className="block font-display text-2xl font-bold text-white">Get grilled</strong> One Dragon at a time finds the weakest part of your project and asks about it.</li>
          <li><strong className="block font-display text-2xl font-bold text-white">Go and test it</strong> Leave with small tests for this week. Come back with the result and your score moves.</li>
          <li><strong className="block font-display text-2xl font-bold text-white">Face the vote</strong> Six Dragons say in or out, and why. Share the verdict or save the report.</li>
        </ol>
      </div>
    </header>
  )
}

function SavedPitches({ onEnterPitch }: { onEnterPitch: EnterPitch }) {
  const [pitches, setPitches] = useState<Session[]>([])
  const [deleting, setDeleting] = useState<string | null>(null)
  useEffect(() => setPitches(listPitches()), [])
  if (!pitches.length) return null
  return (
    <section className="mx-auto max-w-6xl px-5 pt-16">
      <h2 className="font-display text-4xl font-extrabold">Your pitches</h2>
      <p className="mt-2 text-base text-ink/70">Saved on this device only.</p>
      <ul className="mt-5 divide-y divide-ink/15 border-y border-ink/15">
        {pitches.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2">
            <button onClick={() => onEnterPitch({ id: p.id })} className="flex min-w-0 flex-1 items-center gap-4 rounded-xl py-2.5 text-left hover:bg-marigold/20 sm:px-3">
              <span className="w-14 shrink-0 text-center font-display text-4xl font-extrabold">{p.assessment?.score ?? '–'}</span>
              <span className="min-w-0">
                <span className="block truncate text-lg font-semibold">{pitchName(p)}</span>
                <span className="block text-[15px] text-ink/70">
                  {p.scores.length > 1 ? `Went from ${p.scores[0]} to ${p.scores[p.scores.length - 1]}. ` : ''}Continue
                </span>
              </span>
            </button>
            {deleting === p.id ? (
              <span className="flex shrink-0 gap-1 text-sm font-semibold">
                <button
                  onClick={() => {
                    deletePitch(p.id)
                    setPitches(listPitches())
                  }}
                  className="rounded-lg bg-red-700 px-3 py-2.5 text-white"
                >
                  Delete
                </button>
                <button onClick={() => setDeleting(null)} className="rounded-lg px-3 py-2.5 hover:bg-ink/10">Keep</button>
              </span>
            ) : (
              <button onClick={() => setDeleting(p.id)} aria-label={`Delete ${pitchName(p)}`} className="shrink-0 rounded-lg p-3 text-ink/60 hover:bg-ink/10 hover:text-ink">
                <Trash2 size={18} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

// -----------------------------------------------------------------------------
// A working sample of the notebook
// -----------------------------------------------------------------------------
const WORDS: Record<string, { title: string; meaning: string; formula: string; project: string }> = {
  CAC: {
    title: 'CAC, customer acquisition cost',
    meaning: 'What you spend, on average, to get one new paying customer.',
    formula: 'Marketing spend ÷ New paying customers',
    project: 'You spent ₹5,000 on posters and discounts and got 50 students. 5,000 ÷ 50 = ₹100 each.'
  },
  margin: {
    title: 'Gross margin',
    meaning: 'The part of the price you keep after paying for that one sale.',
    formula: '(Price − Cost of one sale) ÷ Price × 100',
    project: 'You charge ₹120 and one order costs ₹78. (120 − 78) ÷ 120 = 35%.'
  },
  retention: {
    title: 'Retention',
    meaning: 'How many customers come back after the first time.',
    formula: 'Customers who came back ÷ All customers × 100',
    project: '90 of your 210 students ordered again. 90 ÷ 210 = 43%.'
  }
}

function TryAWord() {
  const [word, setWord] = useState('CAC')
  const note = WORDS[word]
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
      <h2 className="max-w-3xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">Didn’t get a word? Tap it.</h2>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink/80">
        Every reply works like this one. Tap an underlined word, or select any words, and the notebook explains them
        with your own numbers. In English or Hinglish.
      </p>
      <div className="mt-8 grid overflow-hidden rounded-3xl ring-1 ring-ink/15 md:grid-cols-2">
        <div className="on-ink flex gap-4 bg-ink p-6 text-[#EFE9FB] sm:p-9">
          <DragonFace id="roaster" mood="hard" size={64} className="shrink-0" />
          <div className="text-lg leading-relaxed">
            <p>
              <ExplainableText
                text="Your margin is fine. Your CAC is not. You pay ₹100 to win a student who leaves you ₹42 an order, and your retention is weak, so most never pay it back."
                terms={Object.keys(WORDS)}
                onTerm={(t) => setWord(t in WORDS ? t : 'CAC')}
              />
            </p>
            <p className="mt-4 font-display text-2xl font-bold leading-snug text-white">Why did 120 students order only once?</p>
          </div>
        </div>
        <div aria-live="polite" className="notebook-page py-6 pl-12 pr-6 text-base leading-relaxed sm:min-h-[21rem] sm:py-9 sm:pr-9">
          <p className="font-display text-2xl font-bold">{note.title}</p>
          <p className="mt-2">{note.meaning}</p>
          <p className="mt-5 text-sm font-semibold text-ink/70">Formula</p>
          <p className="font-semibold">{note.formula}</p>
          <div className="mt-5 rounded-xl bg-marigold/25 px-4 py-3">
            <p className="text-sm font-semibold text-ink/70">In this project</p>
            <p>{note.project}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

const EVIDENCE: { points: number; mood: Mood; title: string; body: string }[] = [
  { points: 4, mood: 'hard', title: 'Only your word', body: '“Students will love this.”' },
  { points: 6, mood: 'thinking', title: 'Early proof', body: '“We interviewed 25 students and built a rough version.”' },
  { points: 8, mood: 'neutral', title: 'Tested for real', body: '“80 students used it for a month.”' },
  { points: 10, mood: 'pleased', title: 'Proven', body: '“40 people paid, and 22 paid again.”' }
]

function Scoring() {
  return (
    <section id="scoring" className="scroll-mt-4 bg-[#F1ECFA]">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <h2 className="max-w-3xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">You can’t talk your way to a high score</h2>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink/80">
          You start at zero. Four things are scored out of 10: real need, money, whether you can build it, and whether
          it can grow. Your proof sets the limit for each.
        </p>
        <ol className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {EVIDENCE.map((e) => (
            <li key={e.title} className="flex items-start gap-4 lg:block">
              <DragonFace id="strategist" mood={e.mood} size={88} className="shrink-0" />
              <div>
                <p className="font-display text-5xl font-extrabold leading-none lg:mt-4">
                  {e.points}<span className="ml-1.5 font-sans text-base font-semibold tracking-normal">at most</span>
                </p>
                <p className="mt-2 text-lg font-bold">{e.title}</p>
                <p className="text-base leading-relaxed text-ink/80">{e.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// -----------------------------------------------------------------------------
// Calculator: does one sale make money, and how many are needed to survive?
// -----------------------------------------------------------------------------
function Calculator({ onEnterPitch }: { onEnterPitch: EnterPitch }) {
  const [price, setPrice] = useState(120)
  const [cost, setCost] = useState(78)
  const [sales, setSales] = useState(400)
  const [fixed, setFixed] = useState(15000)

  const profit = price - cost
  const margin = Math.round((profit / price) * 100)
  const breakEven = profit > 0 ? Math.ceil(fixed / profit) : null
  const monthly = sales * profit - fixed
  const mood: Mood = breakEven === null || monthly < 0 ? 'hard' : margin < 30 ? 'neutral' : 'pleased'

  const reading =
    breakEven === null
      ? 'You keep nothing from a sale. Selling more will not help. Raise the price or cut the cost first.'
      : monthly < 0
        ? `You need ${count(breakEven)} sales a month to stop losing money, and you expect ${count(sales)}. Cut the fixed costs or find someone who pays more.`
        : margin < 30
          ? 'It works on paper, but the margin is thin. One discount or refund can wipe it out.'
          : `The sums work, if you really sell ${count(sales)} a month. That is a guess until people pay, so bring proof.`

  const draft = `What we are building: \nWho has the problem: \nOur numbers: we charge ₹${price} per sale, one sale costs us ₹${cost}, fixed costs are ₹${fixed} a month, and we expect to sell ${sales} a month (this is our estimate).\nProof so far: `

  return (
    <section id="calculator" className="mx-auto max-w-6xl scroll-mt-4 px-5 py-16 sm:py-24">
      <h2 className="font-display text-4xl font-extrabold leading-tight sm:text-5xl">Does one sale make money?</h2>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink/80">
        If one sale loses money, a thousand sales lose more. Slide until it looks like your project.
      </p>
      <div className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-6">
          <Slider label="Price of one sale" value={price} display={rupees(price)} min={10} max={1000} step={10} onChange={setPrice} />
          <Slider label="What one sale costs you" hint="Materials, delivery, payment fees, server" value={cost} display={rupees(cost)} min={0} max={1000} step={2} onChange={setCost} />
          <Slider label="Sales you expect each month" value={sales} display={count(sales)} min={10} max={5000} step={10} onChange={setSales} />
          <Slider label="Fixed costs each month" hint="What you pay even with zero sales" value={fixed} display={rupees(fixed)} min={0} max={100000} step={1000} onChange={setFixed} />
        </div>

        <div>
          <p className="text-base font-semibold">Where {rupees(price)} goes</p>
          <div aria-hidden className="mt-2 flex h-20 overflow-hidden rounded-2xl bg-ink font-display text-xl font-bold">
            <div className={`flex min-w-0 items-center overflow-hidden whitespace-nowrap px-4 text-white transition-[width] duration-200 ${profit < 0 ? 'bg-red-700' : ''}`} style={{ width: `${Math.min(100, (cost / price) * 100)}%` }}>
              {cost / price > 0.25 && `${rupees(cost)} cost`}
            </div>
            <div className="flex min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap bg-marigold text-ink">
              {profit / price > 0.25 && <span className="px-4">{rupees(profit)} yours</span>}
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-3 gap-4">
            <Result label="You keep" value={`${margin}%`} bad={profit <= 0} />
            <Result label="Break even" value={breakEven === null ? 'Never' : `${count(breakEven)} sales`} bad={breakEven === null || sales < breakEven} />
            <Result label="Each month" value={rupees(monthly)} bad={monthly < 0} />
          </dl>
          <div className="mt-7 flex min-h-[8rem] items-start gap-4">
            <DragonFace id="roaster" mood={mood} size={76} className="shrink-0" />
            <p aria-live="polite" className="pt-1 text-lg leading-relaxed">{reading}</p>
          </div>
          <button onClick={() => onEnterPitch({ draft })} className="btn-ink mt-3">Pitch with these numbers</button>
        </div>
      </div>
    </section>
  )
}

function Slider({
  label, hint, value, display, min, max, step, onChange
}: {
  label: string
  hint?: string
  value: number
  display: string
  min: number
  max: number
  step: number
  onChange: (n: number) => void
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-4">
        <span className="text-base font-semibold">{label}</span>
        <span className="font-display text-2xl font-bold tabular-nums">{display}</span>
      </span>
      {hint && <span className="block text-sm text-ink/70">{hint}</span>}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-8 w-full cursor-pointer accent-ink"
      />
    </label>
  )
}

function Result({ label, value, bad }: { label: string; value: string; bad: boolean }) {
  return (
    <div>
      <dt className="text-sm text-ink/70">{label}</dt>
      <dd className={`font-display text-xl font-bold tabular-nums sm:text-2xl ${bad ? 'text-red-700' : 'text-green-800'}`}>{value}</dd>
    </div>
  )
}

function Dragons() {
  return (
    <section id="dragons" className="scroll-mt-4 bg-marigold">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <h2 className="font-display text-4xl font-extrabold sm:text-5xl">Who you’ll face</h2>
        <ul className="mt-9 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_DRAGON_PROFILES.map(({ id }) => (
            <li key={id} className="flex items-center gap-4">
              <DragonFace id={id} size={96} className="shrink-0" />
              <div>
                <p className="font-display text-2xl font-bold leading-tight">{dragonById(id).name}</p>
                <p className="mt-1 text-base leading-snug">{DRAGON_FOCUS[id].asks}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
