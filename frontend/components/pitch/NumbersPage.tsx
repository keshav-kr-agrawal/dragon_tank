import React, { useEffect, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { count, FIELDS, fromTotalCost, LABEL, rupees, showBreakEven, showChange, showMargin, showValue, toneOf } from './numbers'
import type { Field, Ledger, NumbersAction, Offer, Project, Results } from './types'

export interface NumbersProps {
  ledger?: Ledger
  /** What the student told the Dragons */
  project: Project
  busy: boolean
  error: string
  onChange: (change: NumbersAction) => void
}

const EMPTY: Results = {
  missing: [], contribution: null, margin: null, margin_note: null, monthly: null, break_even: null, break_even_note: 'unknown'
}

/** The calculator beside the conversation. Speaking, typing and these buttons all change the same numbers. */
export default function NumbersPage({ ledger, project, busy, error, onChange }: NumbersProps) {
  const [editing, setEditing] = useState<Field | null>(null)
  useEffect(() => setEditing(null), [ledger?.revision])

  const shown = ledger?.preview ?? ledger?.baseline
  const saved = ledger?.preview ? ledger.baseline : null
  const result = shown?.result ?? EMPTY
  const total = result.contribution === null && !ledger?.preview ? fromTotalCost(project) : null
  const missing = result.missing.map((f) => LABEL[f].toLowerCase())

  return (
    <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5 text-[15px] leading-relaxed text-ink">
      {!shown || Object.values(shown.values).every((v) => v === null) ? (
        <div>
          <p className="font-display text-2xl font-semibold leading-snug">Does one order make money?</p>
          <p className="mt-2 max-w-sm text-muted">
            Tell the Dragons your price and costs, or fill them in here. The arithmetic is done by a calculator, not by AI.
          </p>
        </div>
      ) : null}

      {ledger?.preview && (
        <div data-stage-thing="What-if" className="rounded-xl border-2 border-dashed border-[#B77900] bg-[#FFF8E6] px-4 py-3">
          <p className="font-semibold">What-if. Your saved plan has not changed.</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => onChange({ action: 'accept' })} className="btn-primary !px-3.5 !py-2 !text-sm">Keep it as my plan</button>
            <button disabled={busy} onClick={() => onChange({ action: 'discard' })} className="btn-secondary !px-3.5 !py-2 !text-sm">Discard</button>
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-5 gap-y-5">
        <Total thing="Contribution" label="Left from one order" value={rupees(result.contribution)} tone={toneOf(result.contribution)} was={saved && rupees(saved.result.contribution)} big />
        <Total thing="Margin" label="Contribution margin" value={showMargin(result)} tone={toneOf(result.contribution)} was={saved && showMargin(saved.result)} />
        <Total thing="Monthly" label="From all orders, a month" value={rupees(result.monthly)} tone={toneOf(result.monthly)} was={saved && rupees(saved.result.monthly)} note="Before fixed costs" />
        <Total thing="Break-even" label="Break even" value={showBreakEven(result)} tone={result.break_even_note === 'never' ? 'text-[#A3211A]' : 'text-ink'} was={saved && showBreakEven(saved.result)} note={result.break_even_note === 'no_fixed' ? 'Add your fixed costs to see this' : result.break_even_note === 'never' ? 'Each order loses money, so more orders do not help' : 'Orders a month to cover fixed costs'} />
      </dl>
      {total && (
        <p className="rounded-xl bg-surface px-4 py-3">
          From your pitch: one sale costs {rupees(total.cost)} in total, so {rupees(total.left)} of {rupees(total.price)} is left ({total.margin}).
          Split that cost below to see your month and try what-ifs.
        </p>
      )}
      {shown && missing.length > 0 && missing.length < 4 && <p className="text-muted">Still needed: {missing.join(', ')}.</p>}
      {error && <p role="alert" className="rounded-xl bg-[#FBE0DE] px-4 py-3 text-[#5F120C]">{error}</p>}

      <section>
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold">{ledger?.preview ? 'Numbers in this what-if' : 'Your numbers'}</h3>
          {ledger?.can_undo && (
            <button disabled={busy} onClick={() => onChange({ action: 'undo' })} className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface disabled:opacity-50">Undo</button>
          )}
        </div>
        <ul className="mt-1 divide-y divide-line">
          {FIELDS.map(({ id, label, hint }) => {
            const value = shown?.values[id] ?? null
            const before = saved && saved.values[id] !== value ? saved.values[id] : undefined
            return (
              <li key={id} className="py-2">
                {editing === id ? (
                  <EditNumber
                    field={id}
                    value={value}
                    inWhatIf={Boolean(ledger?.preview)}
                    canTry={Boolean(shown && shown.result.contribution !== null)}
                    busy={busy}
                    onCancel={() => setEditing(null)}
                    onSave={(n, whatIf) => onChange({ action: 'edit', edits: [{ field: id, value: n }], what_if: whatIf })}
                  />
                ) : (
                  <button data-stage-thing={label} onClick={() => setEditing(id)} className="flex w-full items-center gap-3 rounded-lg px-1 py-1.5 text-left hover:bg-surface">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-sm text-muted">{hint}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-lg font-semibold tabular-nums">{showValue(id, value)}</span>
                      {before !== undefined && <span className="block text-sm text-muted">saved: {showValue(id, before)}</span>}
                    </span>
                    <Pencil size={15} className="shrink-0 text-muted" aria-label="Change" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="border-t border-line pt-4 text-sm text-muted">
        <p>Left from one order = price − ingredients − delivery − other costs</p>
        {shown && result.contribution !== null && (
          <p className="font-semibold tabular-nums text-ink">
            {rupees(result.contribution)} = {(['price', 'ingredients', 'delivery', 'other'] as const).map((f) => rupees(shown.values[f])).join(' − ')}
          </p>
        )}
        <p>Break even = fixed costs ÷ what is left from one order, rounded up</p>
      </section>

      {ledger && ledger.history.length > 0 && (
        <section className="border-t border-line pt-4">
          <h3 className="font-display text-xl font-semibold">What changed</h3>
          <ol className="mt-2 space-y-2">
            {[...ledger.history].reverse().map((h) => (
              <li key={h.revision} className="flex items-baseline justify-between gap-4">
                <span>
                  <span className="font-semibold">{KIND[h.kind]}</span>
                  {h.changes.length > 0 && <>: {h.changes.map(showChange).join(', ')}</>}
                </span>
                <span className={`shrink-0 tabular-nums ${toneOf(h.contribution)}`}>{rupees(h.contribution)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {ledger && ledger.offers.length > 0 && (
        <section className="border-t border-line pt-4">
          <h3 className="font-display text-xl font-semibold">Practice offers</h3>
          <p className="mt-1 text-sm text-muted">For learning only. Nobody is offering real money.</p>
          <ul className="mt-2 space-y-1.5">
            {ledger.offers.map((o) => (
              <li key={o.round} className="flex items-baseline justify-between gap-4">
                <span>{rupees(o.amount)} for {o.equity}%</span>
                <span className="text-muted">{OFFER_STATUS[o.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

const KIND = { accepted: 'Plan', preview: 'What-if', undone: 'Undone', discarded: 'What-if discarded', kept: 'What-if kept' }
const OFFER_STATUS = { open: 'Waiting for you', accepted: 'You accepted', declined: 'You declined', countered: 'You asked for something else', replaced: 'Replaced' }

function Total({ thing, label, value, tone, was, note, big }: { thing: string; label: string; value: string; tone: string; was: string | null; note?: string; big?: boolean }) {
  return (
    <div data-stage-thing={thing} className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`font-display font-bold tabular-nums ${big ? 'text-4xl' : 'text-2xl'} ${tone}`}>{value}</dd>
      {was !== null && was !== value && <dd className="text-sm text-muted">saved plan: {was}</dd>}
      {note && <dd className="text-[13px] text-muted">{note}</dd>}
    </div>
  )
}

function EditNumber({
  field, value, inWhatIf, canTry, busy, onSave, onCancel
}: {
  field: Field
  value: number | null
  inWhatIf: boolean
  canTry: boolean
  busy: boolean
  onSave: (value: number, whatIf: boolean) => void
  onCancel: () => void
}) {
  const [text, setText] = useState(value === null ? '' : String(field === 'volume' ? value : value / 100))
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.select(), [])
  const number = Number(text)
  const valid = text.trim() !== '' && number >= 0 && (field !== 'volume' || Number.isInteger(number))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid && !busy) onSave(number, inWhatIf)
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onCancel()
      }}
      className="rounded-xl bg-surface p-3"
    >
      <label className="block font-semibold">
        {LABEL[field]}{field !== 'volume' && ', in rupees'}
        <input
          ref={input}
          autoFocus
          type="number"
          inputMode="decimal"
          min={0}
          step={field === 'volume' ? 1 : 0.01}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field mt-1 w-full px-3.5 py-2.5 font-normal"
        />
      </label>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button type="submit" disabled={!valid || busy} className="btn-primary !px-3.5 !py-2 !text-sm">{inWhatIf ? 'Change the what-if' : 'Save'}</button>
        {!inWhatIf && canTry && (
          <button type="button" disabled={!valid || busy} onClick={() => onSave(number, true)} className="btn-secondary !px-3.5 !py-2 !text-sm">Try as a what-if</button>
        )}
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white">Cancel</button>
      </div>
    </form>
  )
}

/** The same numbers in one line, for phones, where the notebook is closed most of the time */
export function NumbersStrip({ ledger, project, inCall, onOpen }: {
  ledger: Ledger
  project: Project
  /** Mira points at every number, also at the ones that are still missing */
  inCall: boolean
  onOpen: () => void
}) {
  const shown = ledger.preview ?? ledger.baseline
  const total = shown.result.contribution === null && !ledger.preview ? fromTotalCost(project) : null
  const left = total ? total.left : shown.result.contribution
  const items = ([
    ['Contribution', rupees(left), toneOf(left)],
    ['Margin', total ? total.margin : showMargin(shown.result), toneOf(left)],
    ['Monthly', rupees(shown.result.monthly), toneOf(shown.result.monthly)],
    ['Break-even', showBreakEven(shown.result), 'text-ink'],
    ...FIELDS.map((f) => [f.label, showValue(f.id, shown.values[f.id]), 'text-ink'])
  ] as [string, string, string][]).filter(([, value]) => inCall || value !== '–')
  return (
    <button onClick={onOpen} aria-label="Open your numbers" className={`flex shrink-0 gap-5 overflow-x-auto border-b px-4 py-2 text-left [scrollbar-width:none] lg:hidden ${ledger.preview ? 'border-[#B77900] bg-[#FFF8E6]' : 'border-line'}`}>
      {ledger.preview && <span data-stage-thing="What-if" className="shrink-0 self-center rounded-md border border-dashed border-[#B77900] px-2 py-1 text-xs font-bold">What-if</span>}
      {items.map(([name, value, tone]) => (
        <span key={name} data-stage-thing={name} className="shrink-0">
          <span className="block text-xs text-muted">{name === 'Contribution' ? 'One order' : name}</span>
          <span className={`block text-[15px] font-bold tabular-nums ${tone}`}>{value}</span>
        </span>
      ))}
    </button>
  )
}

export function OfferCard({ offer, busy, onChange }: { offer: Offer; busy: boolean; onChange: NumbersProps['onChange'] }) {
  return (
    <section data-stage-thing="Offer" aria-label="Practice offer" className="vote-in rounded-2xl border-2 border-ink p-5">
      <p className="text-sm font-semibold text-muted">Practice offer, round {offer.round}. Fictional, no real money.</p>
      <p className="mt-1 font-display text-3xl font-bold">{rupees(offer.amount)} for {offer.equity}%</p>
      <p className="mt-1 text-[15px] text-muted">
        Your company would be worth {rupees(offer.post)} after the money comes in, {rupees(offer.pre)} before it.
      </p>
      {offer.why && <p className="mt-2">{offer.why}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button disabled={busy} onClick={() => onChange({ action: 'offer_yes' })} className="btn-primary !px-4 !py-2.5 !text-sm">Accept</button>
        <button disabled={busy} onClick={() => onChange({ action: 'offer_no' })} className="btn-secondary !px-4 !py-2.5 !text-sm">Decline</button>
        <span className="text-sm text-muted">Or say what you want instead.</span>
      </div>
    </section>
  )
}

/** For the report: how the plan began, what each crisis did to it, and where it stands */
export function storyLines(ledger: Ledger): { title: string; text: string }[] {
  const { first, crises, final } = ledger.story
  const sum = (r: Results) =>
    r.contribution === null ? 'not enough numbers yet'
      : `${rupees(r.contribution)} from one order, margin ${showMargin(r)}${r.monthly === null ? '' : `, ${rupees(r.monthly)} a month before fixed costs`}`
  const ending = { kept: 'You kept it as your plan.', discarded: 'You discarded it.', undone: 'You undid it.', open: 'You have not decided yet.' }
  return [
    ...(first ? [{ title: 'First plan', text: sum(first.result) }] : []),
    ...crises.map((c, i) => ({
      title: crises.length > 1 ? `What-if ${i + 1}` : 'What-if',
      text: `${c.shock.map(showChange).join(', ')}: ${sum(c.shock_result)}. ${
        c.response_result ? `Your answer: ${c.response.map(showChange).join(', ')}, which gives ${sum(c.response_result)}.` : 'You did not try an answer to it.'
      } ${ending[c.ending]}`
    })),
    ...(final.result.contribution !== null ? [{ title: 'Plan now', text: `${sum(final.result)}${final.result.break_even ? `. Break even at ${count(final.result.break_even)} orders a month` : ''}` }] : [])
  ]
}
