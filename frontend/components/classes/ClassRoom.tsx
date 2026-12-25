'use client'

import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useState } from 'react'
import ClassReport from './ClassReport'
import CopyButton from './CopyButton'
import { classReport, ClassReportData, forgetClass, myClasses, rememberClass, removeClass, removeTeam, teamReport } from './data'

/** The teacher's private page. The secret key is the part of the address after the #. */
export default function ClassRoom({ code }: { code: string }) {
  const router = useRouter()
  const [key, setKey] = useState<string | null>(null)
  const [data, setData] = useState<ClassReportData | null>(null)
  const [error, setError] = useState('')
  const [sure, setSure] = useState(false)
  const [origin, setOrigin] = useState('')

  const load = useCallback(async (secret: string) => {
    try {
      const report = await classReport(code, secret)
      setData(report)
      setError('')
      rememberClass({ code: report.code, name: report.name, organiser: report.organiser, key: secret })
    } catch (e) {
      setError((e as Error).message)
    }
  }, [code])

  useEffect(() => {
    const secret = window.location.hash.slice(1) || myClasses().find((c) => c.code === code.toUpperCase())?.key || ''
    setOrigin(window.location.origin)
    setKey(secret)
    if (!secret) return
    void load(secret)
    // New submissions appear by themselves while the page is on screen, for example on a projector
    const refresh = () => document.visibilityState === 'visible' && void load(secret)
    const timer = setInterval(refresh, 30_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [code, load])

  if (key === '') {
    return (
      <>
        <h1 className="font-display text-4xl font-bold">This page is for the teacher</h1>
        <p className="mt-3 max-w-xl">Open the private link you saved when you made the class. If you are a student, use the join link instead.</p>
        <p className="mt-6"><a href={`/join/${code}`} className="btn-primary">Join as a student</a></p>
      </>
    )
  }
  if (!data) {
    return error ? (
      <div role="alert">
        <h1 className="font-display text-4xl font-bold">The class did not open</h1>
        <p className="mt-3">{error}</p>
        <button onClick={() => key && void load(key)} className="btn-primary mt-5">Try again</button>
      </div>
    ) : <p role="status" className="text-muted">Opening the class…</p>
  }

  const joinLink = `${origin}/join/${data.code}`
  return (
    <>
      <h1 className="font-display text-4xl font-bold [overflow-wrap:anywhere]">{data.name}</h1>
      {data.organiser && <p className="mt-1 text-muted">{data.organiser}</p>}

      <div className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2">
        <div className="bg-white p-5 sm:p-6">
          <p className="font-semibold">For your students</p>
          <p className="mt-1 break-all text-muted">{joinLink}</p>
          <p className="mt-1 text-muted">Or class code <strong className="font-display text-lg tracking-wider text-ink">{data.code}</strong></p>
          <p className="mt-4"><CopyButton primary text={joinLink} label="Copy the student link" /></p>
        </div>
        <div className="bg-white p-5 sm:p-6">
          <p className="font-semibold">Only for you</p>
          <p className="mt-1 text-muted">Save your private link now. It is the only way back in from another device, and we cannot recover it.</p>
          <p className="mt-4"><CopyButton text={`${origin}/classes/${data.code}#${key}`} label="Copy my private link" /></p>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 font-semibold text-red-800">{error}</p>}

      <div className="mt-12">
        {data.teams.length ? (
          <ClassReport
            data={data}
            loadTeam={(team) => teamReport(code, team.id, key!)}
            onRemove={async (team) => {
              try {
                await removeTeam(code, team.id, key!)
              } catch (e) {
                return setError((e as Error).message)
              }
              await load(key!)
            }}
          />
        ) : (
          <>
            <h2 className="font-display text-2xl font-semibold">No team has submitted yet</h2>
            <p className="mt-2 max-w-xl text-muted">Share the student link. Teams appear here after they get their final verdict and press submit. There is room for {data.team_limit} teams.</p>
          </>
        )}
      </div>

      <div className="mt-14 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <button
          className={sure ? 'btn-primary !bg-red-700 !py-2.5 !text-sm' : 'btn-secondary !py-2.5 !text-sm'}
          onClick={async () => {
            if (!sure) return setSure(true)
            try {
              await removeClass(code, key!)
              forgetClass(data.code)
              router.push('/classes')
            } catch (e) {
              setError((e as Error).message)
            }
          }}
        >
          {sure ? 'Yes, delete the class and every submission' : 'Delete this class'}
        </button>
        {sure && <button className="btn-secondary !py-2.5 !text-sm" onClick={() => setSure(false)}>Keep it</button>}
        <p className="text-sm text-muted">Delete it when the course is over. Students’ work should not stay here longer than you need it.</p>
      </div>
    </>
  )
}
