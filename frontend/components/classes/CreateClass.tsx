'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { createClass, myClasses, MyClass, rememberClass } from './data'

export default function CreateClass() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [organiser, setOrganiser] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mine, setMine] = useState<MyClass[]>([])
  useEffect(() => setMine(myClasses()), [])

  return (
    <>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (name.trim().length < 2) return
          setBusy(true)
          setError('')
          try {
            const room = await createClass(name.trim(), organiser.trim())
            rememberClass(room)
            // The key sits after the #, so it is never sent to a server or written to its logs
            router.push(`/classes/${room.code}#${room.key}`)
          } catch (problem) {
            setError((problem as Error).message)
            setBusy(false)
          }
        }}
      >
        <label className="block text-sm font-semibold">
          Class or event name
          <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Entrepreneurship, 3rd year" className="field mt-1 w-full px-3.5 py-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold">
          Your name or college, so students know whose class it is
          <input maxLength={80} value={organiser} onChange={(e) => setOrganiser(e.target.value)} className="field mt-1 w-full px-3.5 py-3 font-normal" />
        </label>
        <button type="submit" disabled={busy || name.trim().length < 2} className="btn-primary">{busy ? 'Making…' : 'Make the class'}</button>
        {error && <p role="alert" className="font-semibold text-red-800">{error}</p>}
      </form>
      {mine.length > 0 && (
        <div className="mt-8 border-t border-line pt-5">
          <p className="font-semibold">Your classes on this device</p>
          <ul className="mt-1">
            {mine.map((c) => (
              <li key={c.code}><Link href={`/classes/${c.code}#${c.key}`} className="inline-block py-1.5 underline underline-offset-4">{c.name}</Link></li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
