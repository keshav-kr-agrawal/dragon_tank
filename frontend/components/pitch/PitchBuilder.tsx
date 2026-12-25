import React, { useEffect, useRef, useState } from 'react'

const QUESTIONS = [
  { key: 'Who has the problem', ask: 'Who has the problem?', hint: 'One specific group. “Hostel students who study after 11 pm” is better than “students”.' },
  { key: 'What goes wrong for them', ask: 'What goes wrong for them?', hint: 'What do they do about it today, and what does that cost them?' },
  { key: 'What we made', ask: 'What have you made so far?', hint: 'An app, a prototype, a plan. “Nothing yet” is a fair answer.' },
  { key: 'Price, and what one sale costs us', ask: 'What do they pay, and what does one sale cost you?', hint: 'For example: we charge ₹120, and the food, packing and delivery cost ₹78.' },
  { key: 'Proof so far', ask: 'What proof do you have?', hint: 'People who paid, used it or answered your questions. Give the numbers.' }
]
const UNKNOWN = 'we do not know yet'

/** Turns five short questions into a pitch, for students who freeze in front of an empty box. */
export default function PitchBuilder({ onDone, onCancel }: { onDone: (pitch: string) => void; onCancel: () => void }) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<string[]>(QUESTIONS.map(() => ''))
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const question = QUESTIONS[step]
  const last = step === QUESTIONS.length - 1
  const value = answers[step] === UNKNOWN ? '' : answers[step]

  useEffect(() => inputRef.current?.focus(), [step])

  const next = (answer: string) => {
    const all = answers.map((a, i) => (i === step ? answer.trim() : a))
    setAnswers(all)
    if (last) onDone(QUESTIONS.map((q, i) => `${q.key}: ${all[i] || UNKNOWN}`).join('\n'))
    else setStep(step + 1)
  }

  return (
    <form
      className="pt-1"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) next(value)
      }}
    >
      <div className="flex items-center gap-1.5" role="img" aria-label={`Question ${step + 1} of ${QUESTIONS.length}`}>
        {QUESTIONS.map((q, i) => (
          <span key={q.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-marigold' : 'bg-white/20'}`} />
        ))}
      </div>
      <label htmlFor="builder-answer" className="mt-6 block font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
        {question.ask}
      </label>
      <p id="builder-hint" className="mt-2 text-base leading-relaxed text-lilac">{question.hint}</p>
      <textarea
        id="builder-answer"
        ref={inputRef}
        aria-describedby="builder-hint"
        rows={3}
        maxLength={700}
        value={value}
        onChange={(e) => setAnswers((a) => a.map((x, i) => (i === step ? e.target.value : x)))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (value.trim()) next(value)
          }
        }}
        className="mt-4 w-full resize-none rounded-2xl bg-white px-4 py-3 text-base leading-relaxed text-ink outline-none focus:ring-4 focus:ring-marigold"
      />
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button type="submit" disabled={!value.trim()} className="btn-marigold">
          {last ? 'Face the Dragons' : 'Next'}
        </button>
        <button type="button" onClick={() => next(UNKNOWN)} className="btn-dark">I don’t know yet</button>
        <button
          type="button"
          onClick={() => (step ? setStep(step - 1) : onCancel())}
          className="ml-auto px-3 py-3 text-[15px] font-semibold text-lilac hover:text-white"
        >
          Back
        </button>
      </div>
    </form>
  )
}
