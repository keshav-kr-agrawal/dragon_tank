'use client'

import React, { useEffect, useState } from 'react'
import { deleteAllPitches, listPitches } from './pitch/storage'

export default function ClearPitches() {
  const [count, setCount] = useState<number | null>(null)
  const [sure, setSure] = useState(false)
  useEffect(() => setCount(listPitches().length), [])

  if (count === null) return null
  if (!count) return <p role="status" className="font-semibold">There are no pitches saved in this browser.</p>
  return (
    <p className="flex flex-wrap items-center gap-2.5">
      <button
        className={sure ? 'btn-primary !bg-red-700' : 'btn-secondary'}
        onClick={() => {
          if (!sure) return setSure(true)
          deleteAllPitches()
          setCount(0)
        }}
      >
        {sure ? 'Yes, delete them for good' : `Delete ${count === 1 ? 'the pitch' : `all ${count} pitches`} in this browser`}
      </button>
      {sure && <button className="btn-secondary" onClick={() => setSure(false)}>Keep them</button>}
    </p>
  )
}
