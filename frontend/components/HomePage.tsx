'use client'

import React, { useState } from 'react'
import { IconArrow } from './IshaanIcons'
import BezelDial from './BezelDial'
import { ALL_DRAGON_PROFILES } from './dragonDialogues'
import { DRAGON_FOCUS, DragonMark } from './pitch/dragons'

interface HomePageProps {
  /** Opens the pitch room, optionally with text already written in the pitch box */
  onEnterPitch: (draft?: string) => void
}

const rupees = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`

const STEPS = [
  {
    title: 'Pitch',
    body: 'Type or speak. Say who has the problem, what you built, what it costs and what proof you have.'
  },
  {
    title: 'Get questioned',
    body: 'One Dragon answers at a time and goes straight for the weakest part of your project.'
  },
  {
    title: 'Understand it',
    body: 'Select any word you do not know. Its meaning and formula appear beside the reply, using your own numbers.'
  },
  {
    title: 'Hear the verdict',
    body: 'All six Dragons say in or out, and why. Download the report with the tests to run next.'
  }
]

const EVIDENCE_STEPS = [
  { points: 4, title: 'Only your word', body: '“Students will love this.”' },
  { points: 6, title: 'Early proof', body: '“We interviewed 25 students and built a rough version.”' },
  { points: 8, title: 'Tested for real', body: '“80 students used it for a month.”' },
  { points: 10, title: 'Proven', body: '“40 people paid, and 22 paid again.”' }
]

export default function HomePage({ onEnterPitch }: HomePageProps) {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans-ui">
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-[#FAF8F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="#top" className="font-display text-2xl font-medium">Dragon Tank</a>
          <nav aria-label="Main" className="hidden items-center gap-7 text-[15px] font-medium text-stone-700 md:flex">
            <a href="#how" className="hover:text-stone-950">How it works</a>
            <a href="#scoring" className="hover:text-stone-950">Scoring</a>
            <a href="#calculator" className="hover:text-stone-950">Calculator</a>
            <a href="#dragons" className="hover:text-stone-950">The Dragons</a>
          </nav>
          <button onClick={() => onEnterPitch()} className="whitespace-nowrap rounded-xl bg-[#1C1917] px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700">
            Start pitching
          </button>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-24">
          <div>
            <h1 className="max-w-xl font-display text-5xl font-medium leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
              Your friends say it’s a great idea. Ask the Dragons.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-stone-700">
              Pitch your college project to six tough business minds. Find out what is weak, understand every word they
              say, and leave knowing what to test this week.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button onClick={() => onEnterPitch()} className="flex items-center gap-2.5 rounded-xl bg-[#1C1917] px-6 py-4 text-base font-semibold text-white hover:bg-stone-700">
                Pitch my project <IconArrow size={17} />
              </button>
              <a href="#calculator" className="rounded-xl px-5 py-4 text-base font-semibold underline decoration-amber-700 decoration-2 underline-offset-4 hover:bg-stone-200/60">
                Check my numbers first
              </a>
            </div>
          </div>
          <img
            src="/images/dragon-tank-hero.jpg"
            alt="A student facing three seated Dragons across a lamp-lit table"
            className="aspect-[3/2] w-full rounded-3xl object-cover shadow-2xl"
          />
        </section>

        <section id="how" className="scroll-mt-20 border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 className="font-display text-4xl font-medium tracking-tight">How it works</h2>
            <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li key={step.title}>
                  <p className="text-lg font-semibold">{i + 1}. {step.title}</p>
                  <p className="mt-1.5 text-base leading-relaxed text-stone-700">{step.body}</p>
                </li>
              ))}
            </ol>

            {/* What selecting a word looks like */}
            <div aria-label="Example of the pitch room" role="group" className="mt-12 grid overflow-hidden rounded-3xl shadow-xl md:grid-cols-[1.15fr_1fr]">
              <div className="pitch-room p-6 text-[#EFE3D3] sm:p-9">
                <div className="flex gap-3.5">
                  <DragonMark id="roaster" size={38} />
                  <div className="text-base leading-relaxed sm:text-lg">
                    <p className="text-sm text-[#CDBBA6]">Example reply</p>
                    <p className="mt-1">
                      You make ₹42 on each order, but a new student costs you ₹100 in posters and discounts. With a{' '}
                      <mark className="rounded bg-[#F1C27A] px-1 text-stone-950">CAC</mark> of ₹100, you lose money
                      until the third order.
                    </p>
                    <p className="mt-3 font-display text-xl leading-snug text-[#FFF7EA] sm:text-2xl">
                      How many students have ordered three times?
                    </p>
                  </div>
                </div>
              </div>
              <div className="bg-[#FBF6EC] p-6 text-base leading-relaxed sm:p-9">
                <p className="font-display text-2xl font-medium">CAC</p>
                <p className="mt-2 text-stone-800">What you spend, on average, to get one new paying customer.</p>
                <div className="mt-4 border-l-[3px] border-amber-700 pl-4">
                  <p className="text-[13px] font-semibold text-stone-600">Formula</p>
                  <p className="font-semibold">Marketing spend ÷ New paying customers</p>
                </div>
                <div className="mt-4 rounded-xl bg-amber-100/80 px-4 py-3">
                  <p className="text-[13px] font-semibold text-stone-600">In your project</p>
                  <p>You spent ₹5,000 and got 50 students, so your CAC is ₹100.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="scoring" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 className="max-w-2xl font-display text-4xl font-medium tracking-tight">You cannot talk your way to a high score</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-stone-700">
              Ordinary AI chats tend to praise every idea. Here you start at zero. Real need, money, building it and
              growing it are each scored out of 10, and your evidence sets the limit.
            </p>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
              {EVIDENCE_STEPS.map((s) => (
                <li key={s.title}>
                  <div aria-hidden className="hidden rounded-t-xl bg-amber-700 lg:block" style={{ height: s.points * 14, opacity: 0.35 + s.points * 0.065 }} />
                  <p className="mt-3 text-lg font-semibold">{s.title}</p>
                  <p className="text-base text-stone-700">At most {s.points} out of 10</p>
                  <p className="mt-2 text-base leading-relaxed text-stone-600 lg:min-h-[4.5rem]">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Calculator onEnterPitch={onEnterPitch} />

        <section id="dragons" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 className="font-display text-4xl font-medium tracking-tight">Who you will face</h2>
            <ul className="mt-8 grid gap-x-12 sm:grid-cols-2">
              {ALL_DRAGON_PROFILES.map((d) => (
                <li key={d.id} className="flex items-start gap-4 border-t border-stone-300 py-5">
                  <DragonMark id={d.id} size={44} />
                  <div>
                    <p className="text-lg font-semibold">{d.name}</p>
                    <p className="text-base text-stone-700">Tests: {DRAGON_FOCUS[d.id].toLowerCase()}</p>
                    <p className="mt-1 text-base italic text-stone-600">{d.tagline}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="pitch-room">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 className="max-w-2xl font-display text-4xl font-medium leading-tight tracking-tight text-[#FFF7EA] sm:text-5xl">
              Better to hear it here than after a year of work.
            </h2>
            <button onClick={() => onEnterPitch()} className="mt-8 flex items-center gap-2.5 rounded-xl bg-[#F1C27A] px-6 py-4 text-base font-bold text-stone-950 hover:bg-[#F8D59C]">
              Pitch my project <IconArrow size={17} />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200">
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm leading-relaxed text-stone-600 sm:px-6">
          <p className="font-display text-lg text-stone-900">Dragon Tank</p>
          <p className="mt-1 max-w-3xl">
            A learning tool for students. The Dragons are AI characters inspired by public business personalities. They
            are not the real people, who have not taken part in or approved this site, and no real investment is offered.
          </p>
        </div>
      </footer>
    </div>
  )
}

// -----------------------------------------------------------------------------
// Calculator: does one sale make money, and how many are needed to survive?
// -----------------------------------------------------------------------------
function Calculator({ onEnterPitch }: HomePageProps) {
  const [cost, setCost] = useState(60)
  const [price, setPrice] = useState(120)
  const [sales, setSales] = useState(1000)
  const [fixed, setFixed] = useState(15000)

  const profit = price - cost
  const margin = Math.round((profit / price) * 100)
  const breakEven = profit > 0 ? Math.ceil(fixed / profit) : null
  const monthly = sales * profit - fixed

  const reading =
    breakEven === null
      ? 'You make nothing on each sale, or lose money. Selling more will not help. Raise the price or cut the cost first.'
      : sales < breakEven
        ? `You need ${breakEven.toLocaleString('en-IN')} sales a month to stop losing money, and you expect ${sales.toLocaleString('en-IN')}. Lower the fixed costs or find a customer who pays more.`
        : margin < 30
          ? 'It works on paper, but the margin is thin. One discount, refund or delivery problem can wipe it out.'
          : `The sums work if you really sell ${sales.toLocaleString('en-IN')} a month. That number is a guess until people pay, so expect the Dragons to ask for proof.`

  const draft = `What we are building: \nWho has the problem: \nOur numbers: we charge ₹${price} per sale, one sale costs us ₹${cost}, fixed costs are ₹${fixed} a month, and we expect to sell ${sales} a month (this is our estimate).\nProof so far: `

  return (
    <section id="calculator" className="scroll-mt-20 border-y border-stone-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <h2 className="font-display text-4xl font-medium tracking-tight">Check your numbers first</h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-stone-700">
          If one sale loses money, a thousand sales lose more. Move the sliders until they match yours.
        </p>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="space-y-7">
            <Slider label="Price of one sale" value={price} display={rupees(price)} min={10} max={1000} step={10} onChange={setPrice} />
            <Slider label="What one sale costs you" hint="Materials, delivery, payment fees, server" value={cost} display={rupees(cost)} min={0} max={1000} step={5} onChange={setCost} />
            <Slider label="Sales you expect each month" value={sales} display={sales.toLocaleString('en-IN')} min={10} max={10000} step={10} onChange={setSales} />
            <Slider label="Fixed costs each month" hint="What you pay even with zero sales" value={fixed} display={rupees(fixed)} min={0} max={100000} step={1000} onChange={setFixed} />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
              <BezelDial value={margin} label="Gross margin" size={150} />
              <dl className="space-y-3 text-base">
                <Result label="Profit on one sale" value={rupees(profit)} bad={profit <= 0} />
                <Result label="Sales needed to break even" value={breakEven === null ? 'Not possible' : `${breakEven.toLocaleString('en-IN')} a month`} bad={breakEven === null || sales < breakEven} />
                <Result label="Left at the end of the month" value={rupees(monthly)} bad={monthly < 0} />
              </dl>
            </div>
            <p aria-live="polite" className="mt-7 min-h-[5.25rem] text-lg leading-relaxed">{reading}</p>
            <button onClick={() => onEnterPitch(draft)} className="mt-5 flex items-center gap-2.5 rounded-xl bg-[#1C1917] px-5 py-3.5 text-base font-semibold text-white hover:bg-stone-700">
              Pitch with these numbers <IconArrow size={16} />
            </button>
          </div>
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
        <span className="text-lg font-semibold tabular-nums">{display}</span>
      </span>
      {hint && <span className="block text-sm text-stone-600">{hint}</span>}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 h-6 w-full cursor-pointer accent-amber-700"
      />
    </label>
  )
}

function Result({ label, value, bad }: { label: string; value: string; bad: boolean }) {
  return (
    <div>
      <dt className="text-sm text-stone-600">{label}</dt>
      <dd className={`text-xl font-semibold tabular-nums ${bad ? 'text-red-800' : 'text-emerald-800'}`}>{value}</dd>
    </div>
  )
}
