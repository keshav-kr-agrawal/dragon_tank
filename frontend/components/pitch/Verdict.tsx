import React from 'react'
import { Download } from 'lucide-react'
import type { Message, Session, Vote } from './types'
import { DECISION_LABEL, EVIDENCE_LABEL, PILLARS } from './types'
import { DragonMark, dragonById } from './dragons'

const DECISION_STYLE = {
  in: 'bg-emerald-300 text-emerald-950',
  in_if: 'bg-amber-300 text-amber-950',
  out: 'bg-red-300 text-red-950'
}

export function DecisionTag({ decision, short }: { decision: Vote['decision']; short?: boolean }) {
  return (
    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold ${DECISION_STYLE[decision]}`}>
      {short && decision === 'in_if' ? 'In, if…' : DECISION_LABEL[decision]}
    </span>
  )
}

export default function Verdict({ message, session }: { message: Message; session: Session }) {
  return (
    <div className="mt-5 border-t border-white/15 pt-5">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-5xl font-medium text-[#FFF7EA]">{message.score}</span>
        <span className="text-lg font-semibold text-[#F1C27A]">{message.verdict}</span>
      </p>
      <ul className="mt-5 space-y-4">
        {message.votes?.map((vote) => (
          <li key={vote.dragon_id} className="flex gap-3">
            <DragonMark id={vote.dragon_id} size={30} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-semibold text-[#FFF7EA]">{dragonById(vote.dragon_id).name}</span>
                <DecisionTag decision={vote.decision} />
              </p>
              <p className="mt-1">{vote.reason}</p>
              {vote.condition && vote.decision !== 'in' && (
                <p className="mt-1 text-[#CDBBA6]">What would change this: {vote.condition}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <button
        onClick={() => downloadReport(session)}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F1C27A] px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-[#F8D59C]"
      >
        <Download size={16} /> Download my report
      </button>
    </div>
  )
}

function reportText({ messages, assessment, plan, project }: Session) {
  const lines: string[] = ['DRAGON TANK: PROJECT REPORT', '']
  const add = (...l: string[]) => lines.push(...l)

  if (project.name) add(`Project: ${project.name}`)
  if (project.one_liner) add(String(project.one_liner))
  if (assessment) {
    add('', `SCORE: ${assessment.score} out of 100. ${assessment.verdict}`)
    if (assessment.limit) add(assessment.limit)
    for (const { id, label } of PILLARS) {
      const p = assessment.pillars[id]
      add('', `${label}: ${p.score === null ? 'not judged' : `${p.score}/10`} (${EVIDENCE_LABEL[p.evidence]})`, p.why)
      if (p.raise_it) add(`To raise it: ${p.raise_it}`)
    }
    if (assessment.numbers.length) {
      add('', 'YOUR NUMBERS')
      assessment.numbers.forEach((n) => add(`${n.label}: ${n.value} = ${n.working}. ${n.reading}`))
    }
  }

  const verdict = [...messages].reverse().find((m) => m.votes?.length)
  if (verdict) {
    add('', 'VERDICT', verdict.content)
    verdict.votes?.forEach((v) => {
      add('', `${dragonById(v.dragon_id).name}: ${DECISION_LABEL[v.decision]}`, v.reason)
      if (v.condition && v.decision !== 'in') add(`What would change this: ${v.condition}`)
    })
  }
  if (plan) {
    if (plan.red_flags.length) add('', 'WHAT COULD KILL THIS PROJECT', ...plan.red_flags.map((f) => `- ${f}`))
    if (plan.next_steps.length) {
      add('', 'NEXT 30 DAYS')
      plan.next_steps.forEach((s, i) =>
        add(`${i + 1}. ${s.task}`, ...[s.how, s.done_when && `Result to look for: ${s.done_when}`, s.effort].filter(Boolean).map((x) => `   ${x}`))
      )
    }
  }
  add('', 'FULL CONVERSATION')
  messages.forEach((m) =>
    add('', `${m.role === 'founder' ? 'You' : dragonById(m.dragonId).name}:`, [m.content, m.question].filter(Boolean).join('\n'))
  )
  add('', 'This is AI feedback for learning. The Dragons are AI characters, not the real people. Check facts before you act on them.')
  return lines.join('\n')
}

function downloadReport(session: Session) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', reportText(session)], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'dragon-tank-report.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
