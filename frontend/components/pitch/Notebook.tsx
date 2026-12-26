import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, RotateCw, X } from 'lucide-react'
import type { Assessment, NextStep, Note, Plan, Session } from './types'
import { EVIDENCE_LABEL, openSteps, PILLARS } from './types'
import KitPage from './KitPage'
import NumbersPage, { storyLines, type NumbersProps } from './NumbersPage'
import { IconSend } from '../IshaanIcons'

export type NotebookTab = 'notes' | 'plan' | 'score' | 'numbers' | 'kit'

interface NotebookProps {
  tab: NotebookTab
  onTab: (tab: NotebookTab) => void
  notes: Note[]
  openNoteId: string | null
  onOpenNote: (id: string | null) => void
  onAsk: (question: string) => void
  onFollowUp: (note: Note, question: string) => void
  onRetry: (note: Note, parent?: Note) => void
  onTerm: (term: string, context: string) => void
  hinglish: boolean
  onHinglish: (on: boolean) => void
  plan: Plan | null
  tests: Session['tests']
  /** Sends the result of a real-world test to the Dragons */
  onReport: (task: string, result: string) => void
  busy: boolean
  scores: number[]
  assessment: Assessment | null
  numbers: NumbersProps
  kit: React.ComponentProps<typeof KitPage>
  onClose: () => void
}

const TABS: { id: NotebookTab; label: string }[] = [
  { id: 'notes', label: 'Notes' },
  { id: 'plan', label: 'To do' },
  { id: 'score', label: 'Score' },
  { id: 'numbers', label: 'Numbers' },
  { id: 'kit', label: 'My pitch' }
]

export default function Notebook(props: NotebookProps) {
  const { tab, onTab, onClose } = props
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-ink">
      <div className="flex items-center gap-1 border-b border-line px-3 pt-1">
        <div role="tablist" aria-label="Notebook" className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="notebook-page"
              data-stage-thing={`${t.label} tab`}
              data-stage-label={t.label}
              onClick={() => onTab(t.id)}
              className={`shrink-0 border-b-2 px-2 py-3 text-sm sm:px-3 font-semibold transition-colors ${
                tab === t.id
                  ? 'border-ink text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button onClick={onClose} aria-label="Close notebook" className="rounded-lg p-2.5 hover:bg-surface lg:hidden">
          <X size={18} />
        </button>
      </div>

      <div key={tab} id="notebook-page" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {tab === 'notes' && <NotesPage {...props} />}
        {tab === 'plan' && <PlanPage {...props} />}
        {tab === 'score' && <ScorePage {...props} />}
        {tab === 'numbers' && <NumbersPage {...props.numbers} />}
        {tab === 'kit' && <KitPage {...props.kit} />}
      </div>
    </div>
  )
}

// -----------------------------------------------------------------------------
// My notes: meanings, formulas and private questions
// -----------------------------------------------------------------------------
function NotesPage({
  notes, openNoteId, onOpenNote, onAsk, onFollowUp, onRetry, hinglish, onHinglish
}: NotebookProps) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 })
  }, [notes.length])

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-6 pt-4 text-[13px] text-muted">
        <span>Private. The Dragons cannot see this.</span>
        <div role="group" aria-label="Language of explanations" className="flex shrink-0 rounded-lg bg-surface p-0.5">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              aria-pressed={hinglish === value}
              onClick={() => onHinglish(value)}
              className={`rounded-md px-2.5 py-1.5 font-semibold ${
                hinglish === value ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {value ? 'Hinglish' : 'English'}
            </button>
          ))}
        </div>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto py-4 px-6">
        {notes.length === 0 ? (
          <div className="pt-6">
            <p className="font-display text-2xl font-semibold leading-snug">Didn’t get a word?</p>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted">
              Select it in the Dragon&apos;s reply, or click any{' '}
              <span className="border-b-2 border-dotted border-[#B77900]">underlined word</span>. Its meaning, its
              formula and what it means for your project will be written here.
            </p>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted">
              You can also ask anything below. No question is too basic.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {notes.map((note) => (
              <NoteEntry
                key={note.id}
                note={note}
                open={note.id === openNoteId}
                onToggle={() => onOpenNote(note.id === openNoteId ? null : note.id)}
                onFollowUp={onFollowUp}
                onRetry={onRetry}
              />
            ))}
          </div>
        )}
      </div>

      <AskBox label="Ask a private question" placeholder="Ask anything, privately…" onAsk={onAsk} />
    </>
  )
}

function AskBox({
  label, placeholder, onAsk, small, disabled
}: {
  label: string
  placeholder: string
  onAsk: (q: string) => void
  small?: boolean
  disabled?: boolean
}) {
  const [value, setValue] = useState('')
  return (
    <form
      className={`flex items-center gap-2 ${small ? 'mt-3' : 'border-t border-line p-3'}`}
      onSubmit={(e) => {
        e.preventDefault()
        if (!value.trim() || disabled) return
        onAsk(value.trim())
        setValue('')
      }}
    >
      <input
        aria-label={label}
        value={value}
        maxLength={500}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className={`min-w-0 flex-1 rounded-xl border border-[#8A919E] bg-white px-3.5 text-base text-ink placeholder:text-muted sm:text-[15px] ${
          small ? 'py-2' : 'py-2.5'
        }`}
      />
      <button
        type="submit"
        aria-label="Ask"
        disabled={!value.trim() || disabled}
        className="rounded-xl bg-ink p-3 text-white hover:bg-[#33373F] disabled:bg-line disabled:text-muted"
      >
        <IconSend size={16} />
      </button>
    </form>
  )
}

const FOLLOW_UPS = ['Say it more simply', 'Give me another example', 'How do I measure this?']

function NoteEntry({
  note, open, onToggle, onFollowUp, onRetry
}: {
  note: Note
  open: boolean
  onToggle: () => void
  onFollowUp: (note: Note, question: string) => void
  onRetry: (note: Note, parent?: Note) => void
}) {
  const busy = note.followUps.some((f) => f.status === 'loading')
  return (
    <article className="py-4 first:pt-0">
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-start justify-between gap-3 text-left">
        <h3 className="font-display text-xl font-semibold leading-tight [overflow-wrap:anywhere]">
          {note.answer?.title ?? (note.text.length > 90 ? `${note.text.slice(0, 90)}…` : note.text)}
        </h3>
        <ChevronDown size={18} className={`mt-1.5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mt-2">
          <Answer note={note} onRetry={() => onRetry(note)} />

          {note.followUps.map((f) => (
            <div key={f.id} className="mt-5 border-t border-dashed border-line pt-4">
              <p className="mb-2 text-[15px] font-semibold">{f.text}</p>
              <Answer note={f} onRetry={() => onRetry(f, note)} />
            </div>
          ))}

          {note.status === 'done' && (
            <>
              <div className="mt-4 flex flex-wrap gap-2">
                {FOLLOW_UPS.map((q) => (
                  <button
                    key={q}
                    disabled={busy}
                    onClick={() => onFollowUp(note, q)}
                    className="rounded-lg border border-[#8A919E] px-3 py-2 text-[13px] font-semibold text-ink hover:border-ink hover:bg-white disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <AskBox
                small
                disabled={busy}
                label={`Ask more about ${note.answer?.title ?? note.text}`}
                placeholder="Still not clear? Ask more…"
                onAsk={(q) => onFollowUp(note, q)}
              />
            </>
          )}
        </div>
      )}
    </article>
  )
}

function Answer({ note, onRetry }: { note: Note; onRetry: () => void }) {
  if (note.status === 'loading') {
    return (
      <div role="status" className="space-y-2.5 py-1">
        <span className="sr-only">Writing the explanation</span>
        {['w-full', 'w-11/12', 'w-2/3'].map((w) => (
          <div key={w} className={`h-3.5 animate-pulse rounded bg-line ${w}`} />
        ))}
      </div>
    )
  }
  if (note.status === 'error' || !note.answer) {
    return (
      <div role="alert" className="text-[15px] text-ink">
        <p>{note.error}</p>
        <button onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 py-1 font-semibold text-ink underline underline-offset-4">
          <RotateCw size={14} /> Try again
        </button>
      </div>
    )
  }

  const a = note.answer
  return (
    <div data-explainable className="space-y-4 text-[15px] leading-relaxed text-ink">
      <p>{a.meaning}</p>

      {a.formula && (
        <div className="border-l-[3px] border-marigold pl-4">
          <p className="text-[13px] font-semibold text-muted">Formula</p>
          <p className="mt-0.5 text-[17px] font-semibold leading-snug text-ink">{a.formula}</p>
          {a.formula_parts.length > 0 && (
            <dl className="mt-2 space-y-1 text-sm">
              {a.formula_parts.map((p) => (
                <div key={p.name}>
                  <dt className="inline font-semibold">{p.name}: </dt>
                  <dd className="inline text-muted">{p.meaning}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}

      {a.example && <Part title="Worked example">{a.example}</Part>}
      {a.for_you && (
        <div className="rounded-xl bg-surface px-4 py-3">
          <Part title="In your project">{a.for_you}</Part>
        </div>
      )}
      {a.do_next && <Part title="Do this next">{a.do_next}</Part>}
      {a.watch_out && <Part title="Common mistake">{a.watch_out}</Part>}
      {a.source === 'glossary' && (
        <p className="text-[13px] text-muted">
          General explanation from the built-in word list. The AI could not be reached, so this is not about your
          project.
        </p>
      )}
    </div>
  )
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-muted">{title}</p>
      <p className="mt-0.5 whitespace-pre-line">{children}</p>
    </div>
  )
}

// -----------------------------------------------------------------------------
// What to do: guidance for the next answer and the next week
// -----------------------------------------------------------------------------
function EmptyPage({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-6 pt-10">
      <p className="font-display text-2xl font-semibold leading-snug">{title}</p>
      <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted">{body}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-5 first:border-0 first:pt-0">
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <div className="mt-2.5">{children}</div>
    </section>
  )
}

function PlanPage({ plan, tests, onReport, busy }: NotebookProps) {
  const steps = openSteps({ plan, tests })
  if (!plan) {
    return (
      <EmptyPage
        title="Your plan starts after the first pitch."
        body="You will see how to answer the Dragon's question, what could kill the project, and small tests you can run this week."
      />
    )
  }
  return (
    <div data-explainable className="min-h-0 flex-1 space-y-6 overflow-y-auto py-5 px-6 text-[15px] leading-relaxed text-ink">
      {plan.question && (
        <Section title="Your next answer">
          <p className="font-semibold text-ink">{plan.question}</p>
          {plan.answer_tips.length > 0 && (
            <>
              <p className="mt-2 text-muted">A strong answer includes:</p>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-5 marker:text-ink">
                {plan.answer_tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </>
          )}
        </Section>
      )}

      {steps.length > 0 && (
        <Section title="Go and test this">
          <p className="-mt-1 mb-4 text-muted">Come back and report what happened. Real results are how your score goes up.</p>
          <ol className="space-y-6">
            {steps.map((step) => (
              <Test key={step.task} step={step} busy={busy} onReport={onReport} />
            ))}
          </ol>
        </Section>
      )}

      {tests.length > 0 && (
        <Section title="Tests you have done">
          <ul className="space-y-3">
            {tests.map((t) => (
              <li key={t.task}>
                <p className="font-semibold">{t.task}</p>
                <p className="mt-0.5">{t.result}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {plan.red_flags.length > 0 && (
        <Section title="What could kill this project">
          <ul className="list-disc space-y-1.5 pl-5 marker:text-red-600">
            {plan.red_flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </Section>
      )}

      {plan.alternatives.length > 0 && (
        <Section title="What customers use today">
          <ul className="space-y-2">
            {plan.alternatives.map((alt) => (
              <li key={alt.name}>
                <span className="font-semibold text-ink">{alt.name}. </span>
                {alt.why}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-sm text-muted">Suggested by AI. Check each one yourself before you quote it.</p>
        </Section>
      )}

      <Section title="What you have proved so far">
        <p>{plan.strongest_point || 'Nothing yet. That is normal at this stage. One paying customer would change it.'}</p>
      </Section>
    </div>
  )
}

function Test({
  step, busy, onReport
}: {
  step: NextStep
  busy: boolean
  onReport: (task: string, result: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState('')
  return (
    <li>
      <p className="font-semibold">{step.task}</p>
      {step.how && <p className="mt-1">{step.how}</p>}
      {step.done_when && (
        <p className="mt-1.5">
          <span className="font-semibold">Result to look for: </span>
          {step.done_when}
        </p>
      )}
      {step.effort && <p className="mt-1 text-sm text-muted">{step.effort}</p>}
      {!open ? (
        <button onClick={() => setOpen(true)} className="btn-secondary mt-3 !px-4 !py-2 !text-sm">
          I did this
        </button>
      ) : (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (result.trim() && !busy) onReport(step.task, result.trim())
          }}
        >
          <label className="block text-sm font-semibold">
            What happened? Give the numbers, good or bad.
            <textarea
              autoFocus
              rows={3}
              maxLength={2000}
              value={result}
              onChange={(e) => setResult(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#8A919E] bg-white px-3.5 py-2.5 text-base font-normal leading-relaxed sm:text-[15px]"
            />
          </label>
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={!result.trim() || busy} className="rounded-lg bg-ink px-3.5 py-2 text-sm font-bold text-white disabled:bg-line disabled:text-muted">
              Tell the Dragons
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface">
              Cancel
            </button>
          </div>
        </form>
      )}
    </li>
  )
}

// -----------------------------------------------------------------------------
// Score: four pillars, limited by evidence, plus the founder's own arithmetic
// -----------------------------------------------------------------------------
const TONE = { good: 'text-emerald-800', warn: 'text-amber-800', bad: 'text-red-800' }

function ScorePage({ assessment, onTerm, scores, plan, tests, numbers }: NotebookProps) {
  const story = numbers.ledger ? storyLines(numbers.ledger) : []
  const experiment = openSteps({ plan, tests })[0]
  if (!assessment) {
    return (
      <EmptyPage
        title="No score until you pitch."
        body="You start at 0 and earn points with evidence. An opinion can earn at most 4 out of 10. Only paying customers can earn a 10."
      />
    )
  }
  return (
    <div data-explainable className="min-h-0 flex-1 space-y-6 overflow-y-auto py-5 px-6 text-[15px] leading-relaxed text-ink">
      <div data-stage-thing="Report">
        <p className="flex items-baseline gap-2">
          <span className="font-display text-7xl font-bold leading-none text-ink">{assessment.score}</span>
          <span className="text-muted">out of 100</span>
        </p>
        <p className="mt-2 text-lg font-semibold text-ink">{assessment.verdict}</p>
        <p className="mt-1 text-sm text-muted">
          {assessment.limit || `${assessment.judged} of 4 areas judged. Areas you have not discussed earn nothing.`}
        </p>
        {new Set(scores).size > 1 && (
          <p className="mt-2 text-sm font-semibold">
            Your score so far: {scores.slice(-6).join(' → ')}
          </p>
        )}
      </div>

      {plan && (
        <section className="border-t border-line pt-4">
          <h3 className="font-display text-xl font-semibold">In short</h3>
          <dl className="mt-2 space-y-2.5">
            <Short title="Strongest point">{plan.strongest_point || 'Nothing proved yet.'}</Short>
            {plan.red_flags[0] && <Short title="Weakest point">{plan.red_flags[0]}</Short>}
            {experiment && <Short title="Test this next">{experiment.task}{experiment.done_when && `. Result to look for: ${experiment.done_when}`}</Short>}
          </dl>
        </section>
      )}

      {PILLARS.map(({ id, label, question }) => {
        const pillar = assessment.pillars[id]
        return (
          <section key={id} className="border-t border-line pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-xl font-semibold">{label}</h3>
              <span className="font-semibold text-ink">{pillar.score === null ? '–' : `${pillar.score} / 10`}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
              <div
                className="h-full rounded-full bg-marigold transition-[width] duration-700"
                style={{ width: `${(pillar.score ?? 0) * 10}%` }}
              />
            </div>
            <p className="mt-2 text-sm font-semibold text-muted">{EVIDENCE_LABEL[pillar.evidence]}</p>
            <p className="mt-1">{pillar.score === null ? question : pillar.why}</p>
            {pillar.proof && <p className="mt-1.5 text-sm text-muted">You said: “{pillar.proof}”</p>}
            {pillar.raise_it && (
              <p className="mt-1.5">
                <span className="font-semibold">To raise it: </span>
                {pillar.raise_it}
              </p>
            )}
          </section>
        )
      })}

      {plan?.contradictions && plan.contradictions.length > 0 && (
        <section className="border-t border-line pt-4">
          <h3 className="font-display text-xl font-semibold">These do not fit together</h3>
          <ul className="mt-2 space-y-3">
            {plan.contradictions.map((c) => (
              <li key={c.first + c.later}>
                <p>“{c.first}” and “{c.later}”</p>
                {c.why && <p className="mt-0.5 text-muted">{c.why}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {story.length > 0 && (
        <section className="border-t border-line pt-4">
          <h3 className="font-display text-xl font-semibold">How your plan changed</h3>
          <dl className="mt-2 space-y-2.5">
            {story.map((s) => <Short key={s.title} title={s.title}>{s.text}</Short>)}
          </dl>
        </section>
      )}

      <section className="border-t border-line pt-4">
        <h3 className="font-display text-xl font-semibold">Your numbers</h3>
        {assessment.numbers.length === 0 ? (
          <p className="mt-2">Tell the Dragons your price and what one sale costs you. The arithmetic will appear here.</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {assessment.numbers.map((n) => (
              <li key={n.label}>
                <div className="flex items-baseline justify-between gap-3">
                  <button
                    onClick={() => onTerm(n.label, `${n.label}: ${n.value} = ${n.working}. ${n.reading}`)}
                    className="border-b-2 border-dotted border-[#B77900] text-left font-semibold text-ink"
                  >
                    {n.label}
                  </button>
                  <span className={`text-right text-lg font-semibold ${TONE[n.tone]}`}>{n.value}</span>
                </div>
                <p className="mt-1 text-sm text-muted">= {n.working}</p>
                <p className="mt-0.5">{n.reading}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function Short({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] font-semibold text-muted">{title}</dt>
      <dd>{children}</dd>
    </div>
  )
}
