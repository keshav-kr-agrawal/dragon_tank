'use client'

import React, { useEffect, useState } from 'react'
import { ChevronDown, Download } from 'lucide-react'
import { DragonAvatar, VOTE_MOOD } from '../pitch/DragonFace'
import { dragonById } from '../pitch/dragons'
import type { Evidence, PillarId } from '../pitch/types'
import { DecisionTag } from '../pitch/Verdict'
import type { ClassReportData, Team, TeamReport } from './data'

// The same four areas and levels that students see, worded for a teacher
const PILLARS: { id: PillarId; label: string }[] = [
  { id: 'need', label: 'Real need' },
  { id: 'money', label: 'Money' },
  { id: 'feasibility', label: 'Feasibility' },
  { id: 'scale', label: 'Growth' }
]
const EVIDENCE_LABEL: Record<Evidence, string> = {
  not_discussed: 'Not discussed',
  claimed: 'Only their word',
  early_proof: 'Early proof',
  tested: 'Tested for real',
  proven: 'Proven with paying customers'
}

const projectName = (t: Team) => t.summary.project || 'Untitled project'
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
const unproven = (t: Team, id: PillarId) => ['not_discussed', 'claimed'].includes(t.summary.pillars[id].evidence)

/** Everything a teacher needs before a review: who is where, and what the class should work on next. */
export default function ClassReport({
  data, loadTeam, onRemove
}: {
  data: ClassReportData
  loadTeam: (team: Team) => Promise<TeamReport>
  onRemove?: (team: Team) => void
}) {
  const { teams } = data
  const [openId, setOpenId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  if (!teams.length) return null

  const wanted = search.trim().toLowerCase()
  const shown = teams.filter((t) => `${t.team} ${projectName(t)}`.toLowerCase().includes(wanted))
  const areas = PILLARS.map(({ id, label }) => ({
    id,
    label,
    average: mean(teams.map((t) => t.summary.pillars[id].score ?? 0)),
    without: teams.filter((t) => unproven(t, id)).length
  }))
  const weakest = [...areas].sort((a, b) => a.average - b.average)[0]

  return (
    <div>
      {teams.length > 1 && (
        <div className="mb-12 grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
          <div>
            <h2 className="font-display text-2xl font-semibold">Teach this next: {weakest.label.toLowerCase()}</h2>
            <p className="mt-2 text-muted">
              It is the lowest area in this class.{' '}
              {weakest.without > 0 && `${weakest.without} of ${teams.length} teams have no proof for it yet, only their word.`}
            </p>
          </div>
          <ul className="space-y-4">
            {areas.map((a) => (
              <li key={a.id}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-semibold">{a.label}</span>
                  <span className="text-sm text-muted">
                    {a.without ? `${a.without} without proof, ` : ''}average <strong className="text-ink">{a.average.toFixed(1)}</strong> / 10
                  </span>
                </div>
                <div aria-hidden className="mt-1.5 h-2 rounded-full bg-line">
                  <div className="h-full rounded-full bg-marigold" style={{ width: `${a.average * 10}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold">
          {teams.length} {teams.length === 1 ? 'team' : 'teams'}, average {Math.round(mean(teams.map((t) => t.score)))} out of 100
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {teams.length > 10 && (
            <input type="search" aria-label="Find a team" placeholder="Find a team" value={search} onChange={(e) => setSearch(e.target.value)} className="field w-52 px-3.5 py-2 text-[15px]" />
          )}
          <button onClick={() => downloadCsv(data)} className="btn-secondary !px-4 !py-2.5 !text-sm"><Download size={15} /> Download as spreadsheet</button>
        </div>
      </div>

      <div aria-hidden className="mt-5 hidden grid-cols-[4rem_1fr_repeat(4,5.5rem)_2rem] gap-3 border-b border-line pb-2 text-sm text-muted md:grid">
        <span>Score</span><span>Team</span>
        {PILLARS.map((p) => <span key={p.id} className="text-right">{p.label}</span>)}
      </div>
      <ul className="mt-5 border-t border-line md:mt-0 md:border-t-0">
        {shown.map((t) => {
          const open = openId === t.id
          const change = t.score - t.first_score
          return (
            <li key={t.id} className="border-b border-line">
              <button
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : t.id)}
                className="grid w-full grid-cols-[3.5rem_1fr_1.5rem] items-center gap-3 py-3.5 text-left hover:bg-surface md:grid-cols-[4rem_1fr_repeat(4,5.5rem)_2rem]"
              >
                <span className="font-display text-3xl font-bold">{t.score}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{t.team}</span>
                  <span className="block truncate text-sm text-muted">{projectName(t)}</span>
                  {t.attempts > 1 && (
                    <span className={`block text-sm font-semibold ${change > 0 ? 'text-[#17603A]' : 'text-muted'}`}>
                      {change > 0 ? `Up ${change}` : change < 0 ? `Down ${-change}` : 'No change'} after {t.attempts} verdicts
                    </span>
                  )}
                </span>
                {PILLARS.map((p) => {
                  const pillar = t.summary.pillars[p.id]
                  return (
                    <span key={p.id} className="hidden text-right md:block">
                      <span className="sr-only">{p.label}: </span>
                      <span className="font-semibold">{pillar.score ?? '–'}</span>
                      <span className={`block text-xs ${unproven(t, p.id) ? 'text-[#A3211A]' : 'text-muted'}`}>{unproven(t, p.id) ? 'no proof' : 'has proof'}</span>
                    </span>
                  )
                })}
                <ChevronDown size={18} className={`justify-self-end text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && <TeamDetail key={t.updated_at} team={t} load={loadTeam} onRemove={onRemove} />}
            </li>
          )
        })}
      </ul>
      {!shown.length && <p role="status" className="py-5 text-muted">No team matches “{search.trim()}”.</p>}
    </div>
  )
}

function TeamDetail({ team, load, onRemove }: { team: Team; load: (team: Team) => Promise<TeamReport>; onRemove?: (team: Team) => void }) {
  const [report, setReport] = useState<TeamReport | null>(null)
  const [error, setError] = useState('')
  const [sure, setSure] = useState(false)
  useEffect(() => {
    let current = true
    load(team).then((r) => current && setReport(r), (e: Error) => current && setError(e.message))
    return () => { current = false }
    // The key on this component changes when the team submits again
  }, [])
  if (!report) return <p role="status" className={`pb-6 pt-2 ${error ? 'font-semibold text-red-800' : 'text-muted'}`}>{error || 'Opening the report…'}</p>
  return (
    <div className="grid gap-x-14 gap-y-7 pb-8 pt-3 text-[15px] leading-relaxed lg:grid-cols-2">
      <div className="space-y-6">
        <section>
          <h3 className="font-display text-lg font-semibold">{report.assessment.verdict}</h3>
          <p className="mt-1">{report.summary}</p>
        </section>
        {report.red_flags.length > 0 && (
          <section>
            <h3 className="font-display text-lg font-semibold">Ask this team about</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-red-600">{report.red_flags.map((f) => <li key={f}>{f}</li>)}</ul>
          </section>
        )}
        {report.next_steps.length > 0 && (
          <section>
            <h3 className="font-display text-lg font-semibold">Their next tests</h3>
            <ul className="mt-1 space-y-2">
              {report.next_steps.map((s) => (
                <li key={s.task}><span className="font-semibold">{s.task}.</span> {s.done_when}</li>
              ))}
            </ul>
          </section>
        )}
        {report.votes.length > 0 && (
          <section>
            <h3 className="font-display text-lg font-semibold">Votes</h3>
            <ul className="mt-2 space-y-3">
              {report.votes.map((v) => (
                <li key={v.dragon_id} className="flex gap-3">
                  <DragonAvatar id={v.dragon_id} mood={VOTE_MOOD[v.decision]} size={36} />
                  <p><span className="font-semibold">{dragonById(v.dragon_id).name}</span> <DecisionTag decision={v.decision} short /><br />{v.reason}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="space-y-6">
        <section>
          <h3 className="font-display text-lg font-semibold">Proof by area</h3>
          <dl className="mt-1 space-y-3">
            {PILLARS.map(({ id, label }) => {
              const p = report.assessment.pillars[id]
              return (
                <div key={id}>
                  <dt className="font-semibold">{label}: {p.score === null ? 'not judged' : `${p.score} / 10`} <span className="font-normal text-muted">{EVIDENCE_LABEL[p.evidence]}</span></dt>
                  {p.why && <dd>{p.why}</dd>}
                  {p.proof && <dd className="text-muted">They said: “{p.proof}”</dd>}
                </div>
              )
            })}
          </dl>
        </section>
        {report.said && (
          <section>
            <h3 className="font-display text-lg font-semibold">What the students wrote</h3>
            <p className="mt-1 max-h-72 overflow-y-auto whitespace-pre-line rounded-xl bg-surface p-4">{report.said}</p>
          </section>
        )}
        {onRemove && (
          <button onClick={() => (sure ? onRemove(team) : setSure(true))} className={sure ? 'btn-primary !bg-red-700 !py-2 !text-sm' : 'text-sm font-semibold text-muted underline underline-offset-4'}>
            {sure ? 'Yes, remove this team' : 'Remove this team'}
          </button>
        )}
      </div>
    </div>
  )
}

/** Quotes a cell. Text that a spreadsheet would run as a formula is made harmless. */
export function csvCell(value: string | number) {
  const text = typeof value === 'number' ? String(value) : value.replace(/^\s*[=+\-@\t\r]/, "'$&")
  return `"${text.replace(/"/g, '""')}"`
}

function downloadCsv(data: ClassReportData) {
  const rows: (string | number)[][] = [
    ['Team', 'Project', 'Score', 'First score', 'Verdicts', ...PILLARS.flatMap((p) => [p.label, `${p.label}: proof`]), 'Result', 'Biggest risk', 'Last submitted'],
    ...data.teams.map((t) => [
      t.team, projectName(t), t.score, t.first_score, t.attempts,
      ...PILLARS.flatMap((p) => {
        const pillar = t.summary.pillars[p.id]
        return [pillar.score ?? '', EVIDENCE_LABEL[pillar.evidence]]
      }),
      t.summary.verdict, t.summary.risk, new Date(t.updated_at).toLocaleString('en-IN')
    ])
  ]
  // The first character tells Excel that the file is UTF-8, so ₹ and Hindi names survive
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${data.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-dragon-tank.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
