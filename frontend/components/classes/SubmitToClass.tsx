import React, { useEffect, useState } from 'react'
import type { Receipt, Session } from '../pitch/types'
import { joinClass, joinedClass, submitVerdict, withdrawVerdict } from './data'

/** Sends the newest verdict to a teacher or organiser. Nothing is sent until the student presses submit. */
export default function SubmitToClass({
  session, receipt, onSession
}: {
  session: Session
  receipt: Receipt
  onSession: (change: Partial<Session>) => void
}) {
  const sent = session.submission
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState(sent?.code ?? '')
  const [team, setTeam] = useState(sent?.team ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const joined = joinedClass()
    if (!joined || sent) return
    setCode(joined.code)
    setOpen(true)
  }, [sent])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const submit = () =>
    run(async () => {
      const room = await submitVerdict(code, team.trim(), receipt)
      joinClass({ code: room.code, name: room.name, organiser: room.organiser })
      onSession({ submission: { code: room.code, className: room.name, team: team.trim(), signature: receipt.signature } })
      setOpen(false)
    })
  const withdraw = () =>
    run(async () => {
      await withdrawVerdict(sent!.code, receipt)
      onSession({ submission: undefined })
    })

  const problem = error && <p role="alert" className="mt-3 font-semibold text-red-800">{error}</p>

  if (sent && !open) {
    const current = sent.signature === receipt.signature
    return (
      <div className="mt-6 border-t border-line pt-5">
        <p role="status" className="font-semibold">
          {current ? `Submitted to ${sent.className} as ${sent.team}.` : `${sent.className} still has your earlier verdict.`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {!current && <button onClick={submit} disabled={busy} className="btn-primary !py-2.5 !text-sm">Send this verdict</button>}
          <button onClick={withdraw} disabled={busy} className="btn-secondary !py-2.5 !text-sm">Withdraw</button>
        </div>
        {problem}
      </div>
    )
  }

  return (
    <div className="mt-6 border-t border-line pt-5">
      {!open ? (
        <button onClick={() => setOpen(true)} className="font-semibold underline underline-offset-4">Submit to a class or hackathon</button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (code.trim() && team.trim()) void submit()
          }}
        >
          <p className="font-display text-xl font-semibold">Submit to your class</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[9rem_1fr]">
            <label className="text-sm font-semibold">
              Class code
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} autoComplete="off" className="field mt-1 w-full px-3.5 py-2.5 font-normal uppercase" />
            </label>
            <label className="text-sm font-semibold">
              Team name
              <input value={team} onChange={(e) => setTeam(e.target.value)} maxLength={80} className="field mt-1 w-full px-3.5 py-2.5 font-normal" />
            </label>
          </div>
          <p className="mt-3 text-sm text-muted">
            They will see your team name, score, the Dragons’ votes and what you told the Dragons. They will not see your
            private notes. You can withdraw it later.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="submit" disabled={busy || !code.trim() || !team.trim()} className="btn-primary !py-2.5 !text-sm">
              {busy ? 'Submitting…' : 'Submit'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary !py-2.5 !text-sm">Not now</button>
          </div>
          {problem}
        </form>
      )}
    </div>
  )
}
