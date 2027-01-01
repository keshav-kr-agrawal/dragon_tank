import React, { useRef, useState } from 'react'
import { FileText, Presentation, Share2 } from 'lucide-react'
import type { Message, Session, Vote } from './types'
import { DECISION_LABEL, EVIDENCE_LABEL, openSteps, PILLARS } from './types'
import { DragonAvatar, VOTE_MOOD } from './DragonFace'
import { dragonById } from './dragons'
import { storyLines } from './NumbersPage'
import SubmitToClass from '../classes/SubmitToClass'
import { shareVerdict } from './share'
import { pitchName } from './storage'

const DECISION_STYLE = {
  in: 'bg-[#DDF3E4] text-[#0B5A2B]',
  in_if: 'bg-[#FDEFC8] text-[#6B4700]',
  out: 'bg-[#FBE0DE] text-[#8A1C14]'
}

export function DecisionTag({ decision, short }: { decision: Vote['decision']; short?: boolean }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold sm:text-sm ${DECISION_STYLE[decision]}`}>
      {short && decision === 'in_if' ? 'In, if…' : DECISION_LABEL[decision]}
    </span>
  )
}

/** The vote. While `revealed` is below six, the Dragons are still answering one by one. */
export default function Verdict({
  message, session, revealed, onSkip, onKit, onPlan, onSession, children
}: {
  message: Message
  session: Session
  revealed: number
  onSkip: () => void
  /** Opens the notebook page that writes the pitch to present */
  onKit: () => void
  /** Opens the notebook page where the student reports a test */
  onPlan: () => void
  /** Only for the newest verdict, the one that can be submitted to a class */
  onSession?: (change: Partial<Session>) => void
  children: React.ReactNode
}) {
  const listRef = useRef<HTMLUListElement>(null)
  const [problem, setProblem] = useState('')
  const votes = message.votes ?? []
  const finished = revealed >= votes.length
  // Only under the newest verdict: an older one would show today's test
  const step = onSession ? openSteps(session)[0] : undefined

  const share = async () => {
    setProblem('')
    try {
      const faces: Record<string, SVGElement> = {}
      listRef.current?.querySelectorAll<SVGElement>('svg[data-dragon]').forEach((f) => (faces[f.dataset.dragon!] = f))
      await shareVerdict(pitchName(session), message, faces)
    } catch {
      setProblem('The picture could not be made in this browser.')
    }
  }

  return (
    <article aria-label="Final verdict">
      <h2 className="font-display text-3xl font-semibold">In or out?</h2>
      <ul ref={listRef} className="mt-5 space-y-5" aria-live="polite">
        {votes.slice(0, revealed).map((vote) => (
          <li key={vote.dragon_id} className="vote-in flex gap-3.5 text-base leading-relaxed">
            <DragonAvatar id={vote.dragon_id} mood={VOTE_MOOD[vote.decision]} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-semibold">{dragonById(vote.dragon_id).name}</span>
                <DecisionTag decision={vote.decision} />
              </p>
              <p data-explainable className="mt-1">{vote.reason}</p>
              {vote.condition && vote.decision !== 'in' && (
                <p data-explainable className="mt-1 text-muted">What would change this: {vote.condition}</p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {!finished ? (
        <button onClick={onSkip} className="btn-secondary mt-6">Show everyone now</button>
      ) : (
        <div data-score-card className="vote-in mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-7">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-7xl font-bold leading-none">{message.score}</span>
            <span className="text-muted">out of 100</span>
          </p>
          <p className="mt-2 font-display text-2xl font-semibold">{message.verdict}</p>
          <div className="mt-3 text-base leading-relaxed">{children}</div>
          {step && (
            <section aria-label="Your test for this week" className="mt-6 border-l-[3px] border-marigold pl-4">
              <h3 className="text-sm font-semibold text-muted">Do this one thing this week</h3>
              <p className="mt-1 text-lg font-semibold leading-snug">{step.task}</p>
              {step.done_when && <p className="mt-1.5 leading-relaxed"><span className="font-semibold">Result to look for: </span>{step.done_when}</p>}
              <p className="mt-1.5 text-[15px] text-muted">This pitch is saved on this device. Come back with what happened, good or bad, and your score can move.</p>
              <button onClick={onPlan} className="btn-secondary mt-3 !px-4 !py-2 !text-sm">See how to do it</button>
            </section>
          )}
          <div className="mt-6 flex flex-wrap gap-2.5">
            <button onClick={share} className="btn-primary"><Share2 size={17} /> Share my verdict</button>
            <button onClick={() => window.print()} className="btn-secondary"><FileText size={17} /> Save report as PDF</button>
            <button onClick={onKit} className="btn-secondary"><Presentation size={17} /> Write my pitch</button>
          </div>
          {problem && <p role="alert" className="mt-3 text-red-800">{problem}</p>}
          {onSession && session.receipt && <SubmitToClass session={session} receipt={session.receipt} onSession={onSession} />}
        </div>
      )}
    </article>
  )
}

/** Only visible on paper: what a student hands to a teacher or an incubator. */
export function PrintReport({ session }: { session: Session }) {
  const { messages, assessment, plan, project, tests } = session
  const steps = openSteps(session)
  const verdict = [...messages].reverse().find((m) => m.votes?.length)
  if (!assessment || !verdict) return null
  const Heading = ({ children }: { children: React.ReactNode }) => (
    <h2 className="mb-1.5 mt-6 break-after-avoid text-lg font-bold">{children}</h2>
  )
  return (
    <div className="hidden bg-white text-[11pt] leading-normal text-black print:block">
      <p>Dragon Tank project report</p>
      <h1 className="font-display text-3xl font-bold">{pitchName(session)}</h1>
      {project.one_liner && <p className="mt-1">{project.one_liner}</p>}
      <p className="mt-3 text-xl font-bold">{assessment.score} out of 100. {assessment.verdict}</p>
      {assessment.limit && <p>{assessment.limit}</p>}
      <p className="mt-2">{verdict.content}</p>

      <Heading>Score by area</Heading>
      {PILLARS.map(({ id, label }) => {
        const p = assessment.pillars[id]
        return (
          <p key={id} className="mb-2 break-inside-avoid">
            <strong>{label}: {p.score === null ? 'not judged' : `${p.score}/10`}.</strong> {EVIDENCE_LABEL[p.evidence]}. {p.why}{' '}
            {p.raise_it && <>To raise it: {p.raise_it}</>}
          </p>
        )
      })}

      {assessment.numbers.length > 0 && (
        <>
          <Heading>Numbers</Heading>
          {assessment.numbers.map((n) => (
            <p key={n.label} className="mb-1"><strong>{n.label}: {n.value}</strong> = {n.working}. {n.reading}</p>
          ))}
        </>
      )}

      {session.ledger && storyLines(session.ledger).length > 0 && (
        <>
          <Heading>How the plan changed</Heading>
          {storyLines(session.ledger).map((s) => <p key={s.title} className="mb-1"><strong>{s.title}.</strong> {s.text}</p>)}
        </>
      )}
      {plan?.contradictions && plan.contradictions.length > 0 && (
        <>
          <Heading>What does not fit together</Heading>
          {plan.contradictions.map((c) => <p key={c.first + c.later} className="mb-1">“{c.first}” and “{c.later}” {c.why}</p>)}
        </>
      )}

      <Heading>What each Dragon decided</Heading>
      {verdict.votes?.map((v) => (
        <p key={v.dragon_id} className="mb-2 break-inside-avoid">
          <strong>{dragonById(v.dragon_id).name}: {DECISION_LABEL[v.decision]}.</strong> {v.reason}{' '}
          {v.condition && v.decision !== 'in' && <>What would change this: {v.condition}</>}
        </p>
      ))}

      {plan && plan.red_flags.length > 0 && (
        <>
          <Heading>What could kill this project</Heading>
          <ul className="list-disc pl-5">{plan.red_flags.map((f) => <li key={f}>{f}</li>)}</ul>
        </>
      )}
      {tests.length > 0 && (
        <>
          <Heading>Tests already done</Heading>
          {tests.map((t) => <p key={t.task} className="mb-2"><strong>{t.task}.</strong> {t.result}</p>)}
        </>
      )}
      {steps.length > 0 && (
        <>
          <Heading>Next 30 days</Heading>
          <ol className="list-decimal pl-5">
            {steps.map((s) => (
              <li key={s.task} className="mb-2 break-inside-avoid">
                <strong>{s.task}.</strong> {s.how} {s.done_when && <>Result to look for: {s.done_when}</>} {s.effort}
              </li>
            ))}
          </ol>
        </>
      )}

      {session.kit && (
        <>
          <Heading>One-minute pitch</Heading>
          {session.kit.script.map((p) => <p key={p.part} className="mb-2"><strong>{p.part}.</strong> {p.text}</p>)}
          <Heading>Slides</Heading>
          <ol className="list-decimal pl-5">
            {session.kit.slides.map((s) => (
              <li key={s.title} className="mb-2 break-inside-avoid"><strong>{s.title}.</strong> {s.points.join('. ')}</li>
            ))}
          </ol>
        </>
      )}

      <Heading>Full conversation</Heading>
      {messages.filter((m) => !m.votes).map((m) => (
        <p key={m.id} className="mb-2 whitespace-pre-line">
          <strong>{m.role === 'founder' ? 'Student' : dragonById(m.dragonId).name}:</strong> {m.calculator} {m.content} {m.question}
        </p>
      ))}
      <p className="mt-6 text-sm">
        AI feedback for learning. The Dragons are AI characters, not the real people. Check facts before acting on them.
      </p>
    </div>
  )
}
