import React, { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import type { Kit } from './types'

const WORDS_PER_SECOND = 2.3 // a calm speaking pace
const spoken = (kit: Kit) => kit.script.map((p) => p.text).join(' ')

/** Gaps the student must fill, for example [rider cost per order], stand out */
export function WithGaps({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\])/).map((part, i) =>
        i % 2 ? <mark key={i} className="rounded bg-[#FDEFC8] px-1 font-semibold text-[#6B4700]">{part}</mark> : part
      )}
    </>
  )
}

/** The student's own pitch: what to say, what to show, what they will be asked. */
export default function KitPage({
  kit, outdated, status, error, onMake, ready
}: {
  kit?: Kit
  outdated: boolean
  status: 'idle' | 'loading'
  error: string
  onMake: () => void
  ready: boolean
}) {
  const [copied, setCopied] = useState(false)
  const loading = status === 'loading'

  const make = (label: string) => (
    <button onClick={onMake} disabled={!ready || loading} className="btn-primary !py-2.5 !text-sm">
      {loading ? 'Writing…' : label}
    </button>
  )
  const problem = error && <p role="alert" className="mt-3 font-semibold text-red-800">{error}</p>

  if (!kit) {
    return (
      <div className="px-6 pt-8 text-[15px] leading-relaxed">
        <h3 className="font-display text-2xl font-semibold leading-snug">Turn this into a pitch you can present</h3>
        <p className="mt-3 text-muted">
          A one-minute script, a slide outline, and three questions the jury will probably ask. It uses only what you
          have told the Dragons. What is missing is left as a gap for you to fill.
        </p>
        <p className="mt-5">{make('Write my pitch')}</p>
        {!ready && <p className="mt-3 text-sm text-muted">Pitch to the Dragons first. The more they know, the better this gets.</p>}
        {problem}
      </div>
    )
  }

  const words = spoken(kit).split(/\s+/).length
  const copy = async () => {
    const text = [
      ...kit.script.map((p) => `${p.part}\n${p.text}`),
      `SLIDES\n${kit.slides.map((s, i) => `${i + 1}. ${s.title}\n${s.points.map((p) => `- ${p}`).join('\n')}`).join('\n')}`
    ].join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // The browser refused. The text is on screen and can be selected.
    }
  }

  return (
    <div data-explainable className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6 text-[15px] leading-relaxed">
      {outdated && (
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="mb-3">You have told the Dragons more since this was written.</p>
          {make('Update my pitch')}
          {problem}
        </div>
      )}

      {kit.check_numbers.length > 0 && (
        <p className="rounded-xl bg-[#FDEFC8] p-4 text-[#4D3300]">
          <strong>Check before you present: {kit.check_numbers.join(', ')}.</strong> You did not tell the Dragons{' '}
          {kit.check_numbers.length === 1 ? 'this number' : 'these numbers'}. Correct or remove anything you cannot prove.
        </p>
      )}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl font-semibold">Say this</h3>
          <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold hover:bg-surface">
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy all'}
          </button>
        </div>
        <Timer aim={Math.round(words / WORDS_PER_SECOND / 5) * 5} />
        <dl className="mt-4 space-y-4">
          {kit.script.map((p) => (
            <div key={p.part}>
              <dt className="text-[13px] font-semibold text-muted">{p.part}</dt>
              <dd className="mt-0.5 text-base"><WithGaps text={p.text} /></dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-t border-line pt-5">
        <h3 className="font-display text-xl font-semibold">Show this</h3>
        <ol className="mt-3 list-decimal space-y-4 pl-5 marker:font-semibold">
          {kit.slides.map((s) => (
            <li key={s.title} className="pl-1">
              <p className="font-semibold"><WithGaps text={s.title} /></p>
              {s.points.map((p) => <p key={p} className="mt-0.5"><WithGaps text={p} /></p>)}
              {s.show && <p className="mt-1 text-sm text-muted">Put here: {s.show}</p>}
            </li>
          ))}
        </ol>
      </section>

      {kit.hard_questions.length > 0 && (
        <section className="border-t border-line pt-5">
          <h3 className="font-display text-xl font-semibold">Be ready for this</h3>
          <ul className="mt-3 space-y-4">
            {kit.hard_questions.map((q) => (
              <li key={q.question}>
                <p className="font-semibold">{q.question}</p>
                <p className="mt-0.5">{q.prepare}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Timer({ aim }: { aim: number }) {
  const [started, setStarted] = useState<number | null>(null)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!started) return
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250)
    return () => clearInterval(timer)
  }, [started])
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <div className="mt-2 flex items-center gap-3 rounded-xl border border-line p-3">
      <button
        className="btn-secondary !px-4 !py-2 !text-sm"
        onClick={() => {
          if (started) return setStarted(null)
          setSeconds(0)
          setStarted(Date.now())
        }}
      >
        {started ? 'Stop' : seconds ? 'Try again' : 'Practise aloud'}
      </button>
      <span className="font-display text-2xl font-semibold tabular-nums">{clock}</span>
      <span className="text-sm text-muted">
        {!started && seconds
          ? seconds > aim * 1.25 ? 'Too long. Cut a sentence.' : seconds < aim * 0.7 ? 'Too fast. Slow down.' : 'Good pace.'
          : `About ${aim} seconds at a calm pace`}
      </span>
    </div>
  )
}
