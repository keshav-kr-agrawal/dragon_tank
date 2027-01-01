'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { ALL_DRAGON_PROFILES } from './dragonDialogues'
import { DragonAvatar, Mood } from './pitch/DragonFace'
import { DRAGON_FOCUS, dragonById } from './pitch/dragons'
import ExplainableText from './pitch/ExplainableText'
import { deletePitch, listPitches, pitchName } from './pitch/storage'
import { openSteps, type Session } from './pitch/types'
import { Logo, SiteFooter } from './SiteShell'

type EnterPitch = (options?: { id?: string; draft?: string }) => void

const rupees = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`
const count = (n: number) => n.toLocaleString('en-IN')

export default function HomePage({ onEnterPitch }: { onEnterPitch: EnterPitch }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-2.5">
          <Logo />
          <nav aria-label="Main" className="hidden gap-7 text-[15px] font-semibold text-muted md:flex">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#scoring" className="hover:text-ink">Scoring</a>
            <a href="#calculator" className="hover:text-ink">Calculator</a>
            <a href="#questions" className="hover:text-ink">Questions</a>
            <Link href="/classes" className="hover:text-ink">For colleges</Link>
          </nav>
          <button onClick={() => onEnterPitch()} className="btn-primary !px-4 !py-2.5 !text-sm">Start pitching</button>
        </div>
      </header>
      <main>
        <Hero onEnterPitch={onEnterPitch} />
        <SavedPitches onEnterPitch={onEnterPitch} />
        <Dragons />
        <HowItWorks />
        <Scoring />
        <Calculator onEnterPitch={onEnterPitch} />
        <section className="border-t border-line bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-6 px-5 py-12">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold sm:text-3xl">Teaching a class or running a hackathon?</h2>
              <p className="mt-2 text-base leading-relaxed text-muted sm:text-lg">
                Give your teams one link. See every project’s score, its proof, and where the whole class is weak.
              </p>
            </div>
            <Link href="/classes" className="btn-primary">Set up a class</Link>
          </div>
        </section>
        <Questions />
        <section className="border-t border-line px-5 py-20 text-center">
          <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-5xl">
            Better to hear it here than after a year of work.
          </h2>
          <button onClick={() => onEnterPitch()} className="btn-primary mt-7 !px-7 !py-3.5 !text-base">Pitch my project</button>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}

// -----------------------------------------------------------------------------
// Hero: the product itself, working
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

function Hero({ onEnterPitch }: { onEnterPitch: EnterPitch }) {
  const [word, setWord] = useState('CAC')
  const note = WORDS[word]
  return (
    <section className="border-b border-line bg-surface">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 lg:grid-cols-[1fr_1.08fr] lg:gap-14 lg:py-20">
        <div>
          <h1 className="font-display text-[2.6rem] font-bold leading-[1.04] sm:text-6xl">
            Your friends say it’s a great idea. Ask the Dragons.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Pitch your college project to six AI investors. Find out what is weak, understand every business word, and
            leave with tests you can run this week.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button onClick={() => onEnterPitch()} className="btn-primary !px-6 !py-3.5 !text-base">Pitch my project</button>
            <a href="#scoring" className="btn-secondary !px-6 !py-3.5 !text-base">How scoring works</a>
          </div>
          <p className="mt-4 text-sm text-muted">No account needed.</p>
        </div>

        <div role="group" aria-label="Example of a reply" className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_12px_40px_-16px_rgba(23,25,30,0.18)]">
          <div className="space-y-5 p-5 text-[15px] leading-relaxed sm:p-6">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#ECEEF2] px-4 py-2.5">
              We sold snacks to 210 hostel students last month at ₹120 an order.
            </p>
            <div className="flex gap-3">
              <DragonAvatar id="roaster" mood="hard" />
              <div>
                <p className="font-semibold">Ashneer Grover <span className="font-normal text-muted">AI character</span></p>
                <p className="mt-0.5">
                  <ExplainableText
                    text="Your margin is fine. Your CAC is not. You pay ₹100 to win a student who leaves you ₹42 an order, and your retention is weak."
                    terms={Object.keys(WORDS)}
                    onTerm={(t) => t in WORDS && setWord(t)}
                  />
                </p>
                <p className="mt-2 font-display text-lg font-semibold leading-snug">Why did 120 students order only once?</p>
              </div>
            </div>
          </div>
          <div aria-live="polite" className="border-t border-line p-5 text-[15px] leading-relaxed sm:min-h-[15.5rem] sm:p-6">
            <p className="text-sm text-muted">Tap an underlined word. This note explains it.</p>
            <p className="mt-2 font-display text-lg font-semibold">{note.title}</p>
            <p className="mt-0.5">{note.meaning}</p>
            <p className="mt-3 border-l-[3px] border-marigold pl-3 font-semibold">{note.formula}</p>
            <p className="mt-3"><span className="text-muted">In this project: </span>{note.project}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function SavedPitches({ onEnterPitch }: { onEnterPitch: EnterPitch }) {
  const [pitches, setPitches] = useState<Session[]>([])
  const [deleting, setDeleting] = useState<string | null>(null)
  useEffect(() => setPitches(listPitches()), [])
  if (!pitches.length) return null
  return (
    <section className="mx-auto max-w-6xl px-5 pt-14">
      <h2 className="font-display text-2xl font-semibold sm:text-3xl">Your pitches</h2>
      <p className="mt-2 text-base text-muted">Saved on this device only.</p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {pitches.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2">
            <button onClick={() => onEnterPitch({ id: p.id })} className="flex min-w-0 flex-1 items-center gap-4 rounded-xl py-2.5 text-left hover:bg-surface sm:px-3">
              <span className="w-14 shrink-0 text-center font-display text-4xl font-bold">{p.assessment?.score ?? '–'}</span>
              <span className="min-w-0">
                <span className="block truncate text-lg font-semibold">{pitchName(p)}</span>
                <span className="block text-[15px] text-muted">
                  {p.scores.length > 1 && p.scores[0] !== p.scores[p.scores.length - 1] ? `Went from ${p.scores[0]} to ${p.scores[p.scores.length - 1]}. ` : ''}Continue
                </span>
                {openSteps(p)[0] && (
                  <span className="mt-0.5 line-clamp-2 text-[15px]">
                    <span className="font-semibold">To test: </span>{openSteps(p)[0].task}
                  </span>
                )}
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
                <button onClick={() => setDeleting(null)} className="rounded-lg px-3 py-2.5 hover:bg-surface">Keep</button>
              </span>
            ) : (
              <button onClick={() => setDeleting(p.id)} aria-label={`Delete ${pitchName(p)}`} className="shrink-0 rounded-lg p-3 text-muted hover:bg-surface hover:text-ink">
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
    <section id="calculator" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-16 sm:py-20">
      <h2 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Does one sale make money?</h2>
      <p className="mt-3 max-w-2xl text-base sm:text-lg leading-relaxed text-muted">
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
          <div aria-hidden className="mt-2 flex h-16 overflow-hidden rounded-xl bg-ink font-display text-lg font-semibold">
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
            <DragonAvatar id="roaster" mood={mood} size={56} />
            <p aria-live="polite" className="pt-1 text-base sm:text-lg leading-relaxed">{reading}</p>
          </div>
          <button onClick={() => onEnterPitch({ draft })} className="btn-primary mt-3">Pitch with these numbers</button>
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
      {hint && <span className="block text-sm text-muted">{hint}</span>}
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
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`font-display text-xl font-bold tabular-nums sm:text-2xl ${bad ? 'text-red-700' : 'text-green-800'}`}>{value}</dd>
    </div>
  )
}

function Dragons() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:py-16">
      <h2 className="font-display text-2xl font-semibold sm:text-3xl">Six Dragons. Each tests something different.</h2>
      <ul className="mt-7 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_DRAGON_PROFILES.map(({ id }) => (
          <li key={id} className="flex items-center gap-4">
            <DragonAvatar id={id} size={60} />
            <div>
              <p className="font-semibold">{dragonById(id).name} <span className="font-normal text-muted">on {DRAGON_FOCUS[id].tests.toLowerCase()}</span></p>
              <p className="mt-0.5 text-[15px] leading-snug text-muted">{DRAGON_FOCUS[id].asks}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

const STEPS = [
  { title: 'Pitch and get questioned', body: 'Type, speak, or answer five short questions. One Dragon at a time goes for the weakest point.' },
  { title: 'Test it in the real world', body: 'You get small tests with a clear pass or fail number. Do one, report what happened, and your score moves.' },
  { title: 'Walk into the room ready', body: 'Hear the final vote. Leave with a PDF report, a one-minute script, a slide outline and the questions a jury will ask.' }
]

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-4xl">From an idea to something you can defend</h2>
        <ol className="mt-9 grid gap-x-12 gap-y-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t-2 border-ink pt-4">
              <p className="font-display text-xl font-semibold">{i + 1}. {s.title}</p>
              <p className="mt-2 text-base leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

const EVIDENCE: { points: number; title: string; body: string }[] = [
  { points: 4, title: 'Only your word', body: '“Students will love this.”' },
  { points: 6, title: 'Early proof', body: '“We interviewed 25 students and built a rough version.”' },
  { points: 8, title: 'Tested for real', body: '“80 students used it for a month.”' },
  { points: 10, title: 'Proven', body: '“40 people paid, and 22 paid again.”' }
]

function Scoring() {
  return (
    <section id="scoring" className="scroll-mt-16 border-y border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <h2 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">You can’t talk your way to a high score</h2>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            You start at zero. Real need, money, whether you can build it and whether it can grow are each scored out of
            10. Your proof sets the limit.
          </p>
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
            The limits and the arithmetic are fixed rules. The AI cannot be charmed past them.
          </p>
        </div>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white px-5 sm:px-7">
          {EVIDENCE.map((e) => (
            <li key={e.title} className="py-5">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-lg font-semibold">{e.title}</p>
                <p className="shrink-0 text-muted">up to <span className="font-display text-2xl font-bold text-ink">{e.points}</span> / 10</p>
              </div>
              <p className="mt-0.5 text-muted">{e.body}</p>
              <div aria-hidden className="mt-3 h-1.5 rounded-full bg-line">
                <div className="h-full rounded-full bg-marigold" style={{ width: `${e.points * 10}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

const FAQ = [
  { q: 'Are these the real people?', a: 'No. They are AI characters inspired by public business personalities. The real people have not taken part in or approved this site.' },
  { q: 'Can I get real investment here?', a: 'No. This is practice. The report and the script are meant for your class, a hackathon, an incubator or a real investor later.' },
  { q: 'Will the Dragons insult me?', a: 'No. They are hard on the idea, never on you. Every criticism comes with something you can do about it.' },
  { q: 'I only have an idea. Is it too early?', a: 'No, but expect a low score. You will learn what to test first, usually in a week and for very little money.' },
  { q: 'What if I don’t know the business words?', a: 'Tap or select any words in a reply to get the meaning, the formula and what it means for your project. The Dragons and the explanations can both speak Hinglish.' },
  { q: 'Who can see my pitch?', a: 'Your pitches are saved in your browser, and the text is sent to an AI provider to write the replies. The privacy page says exactly what is kept.' },
  { q: 'Can the AI be wrong?', a: 'Yes. Check facts about laws, prices and competitors yourself before you rely on them.' }
]

function Questions() {
  return (
    <section id="questions" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <h2 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Questions students ask</h2>
        <div className="divide-y divide-line border-y border-line">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="text-2xl font-normal text-muted transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="max-w-xl pb-5 text-base leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
