import Link from 'next/link'
import React from 'react'
import { TextPage } from '../components/SiteShell'

export default function NotFound() {
  return (
    <TextPage title="This page does not exist">
      <p>The link may be old or mistyped. Your saved pitches are on the home page.</p>
      <p><Link href="/" className="btn-primary">Go to the home page</Link></p>
    </TextPage>
  )
}
