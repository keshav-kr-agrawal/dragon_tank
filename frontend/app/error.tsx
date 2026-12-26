'use client'

import React from 'react'
import { TextPage } from '../components/SiteShell'

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <TextPage title="Something broke on this page">
      <p>Your pitches are saved in this browser, so nothing is lost.</p>
      <p className="flex flex-wrap gap-2.5">
        <button onClick={reset} className="btn-primary">Try again</button>
        <a href="/" className="btn-secondary">Go to the home page</a>
      </p>
    </TextPage>
  )
}
