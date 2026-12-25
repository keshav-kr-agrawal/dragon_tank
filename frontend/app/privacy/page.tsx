import type { Metadata } from 'next'
import React from 'react'
import ClearPitches from '../../components/ClearPitches'
import { TextPage } from '../../components/SiteShell'
import { CONTACT_EMAIL } from '../site'

export const metadata: Metadata = { title: 'Privacy' }
export const dynamic = 'force-dynamic'

/** Asks the backend whether it keeps conversations, so this page always says what is true here. */
async function serverKeepsPitches(): Promise<boolean | null> {
  const base = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
  try {
    const response = await fetch(new URL('/api/health', base), { cache: 'no-store', signal: AbortSignal.timeout(3000) })
    return Boolean((await response.json()).supabase_ready)
  } catch {
    return null
  }
}

export default async function PrivacyPage() {
  const kept = await serverKeepsPitches()
  return (
    <TextPage title="Privacy">
      <p>
        You can use Dragon Tank without an account. We do not ask for your name, phone number or email. This page says
        what happens to the words you type.
      </p>

      <h2>What leaves your device</h2>
      <p>
        When you send a pitch, an answer or a private question, the text and the conversation so far go to our server.
        Our server passes them to an AI provider, Google Gemini, or OpenAI if Gemini is not available, which writes the
        reply. Their own privacy terms apply to what they receive.
      </p>
      <p>
        If you use the microphone, your browser turns your speech into text. In some browsers, including Chrome, this
        is done by the browser maker’s online service. We receive only the text.
      </p>
      <p>
        Like most websites, our server and hosting provider see your internet address. We use it to stop one visitor
        from sending too many requests.
      </p>

      <h2>What is saved</h2>
      <ul>
        <li>Your last 20 pitches, with your notes and scores, are saved in this browser on this device. Anyone who uses this browser can open them.</li>
        {kept === false ? (
          <li>Our server does not keep your conversations after it has answered.</li>
        ) : (
          <li>
            Our server {kept ? 'keeps' : 'may keep'} a copy of the conversation, the project facts and the score, under
            a random number. It is not linked to your name, unless you write your name in the pitch.
          </li>
        )}
        <li>There are no advertising or tracking cookies.</li>
      </ul>

      <h2>What not to type</h2>
      <p>
        Leave out phone numbers, addresses, passwords and other people’s private details. If you plan to file a patent,
        do not describe the invention in detail here. The Dragons do not need it to judge your business.
      </p>

      <h2>Delete your pitches</h2>
      <p>This removes everything saved in this browser. It cannot be undone.</p>
      <ClearPitches />
      {CONTACT_EMAIL && (
        <p>
          For anything else about your data, write to{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline underline-offset-4">{CONTACT_EMAIL}</a>.
        </p>
      )}
    </TextPage>
  )
}
