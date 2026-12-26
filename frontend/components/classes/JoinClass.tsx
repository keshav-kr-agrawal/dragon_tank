'use client'

import React, { useEffect, useState } from 'react'
import { ClassInfo, joinClass, showClass } from './data'

export default function JoinClass({ code }: { code: string }) {
  const [room, setRoom] = useState<ClassInfo | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    showClass(code).then(setRoom, (e: Error) => setError(e.message))
  }, [code])

  if (error) {
    return (
      <div role="alert">
        <h1 className="font-display text-4xl font-bold">This link did not work</h1>
        <p className="mt-3">{error}</p>
        <p className="mt-6"><a href="/" className="btn-secondary">Go to the home page</a></p>
      </div>
    )
  }
  if (!room) return <p role="status" className="text-muted">Opening the class…</p>
  return (
    <>
      <h1 className="font-display text-4xl font-bold [overflow-wrap:anywhere]">{room.name}</h1>
      {room.organiser && <p className="!mt-1 text-muted">{room.organiser}</p>}
      <p className="!mt-6 text-lg">Pitch your project to the Dragons, get a verdict, then submit it here.</p>
      <ul>
        <li>Your teacher sees only the verdict you choose to submit: score, votes and what you told the Dragons.</li>
        <li>Your private notes and questions stay private.</li>
        <li>You can improve your project and submit again. They see how far you have come.</li>
      </ul>
      <p className="!mt-7">
        <button className="btn-primary !px-6 !py-3.5 !text-base" onClick={() => {
          joinClass(room)
          window.location.href = '/?view=pitch'
        }}>
          Start my pitch
        </button>
      </p>
    </>
  )
}
