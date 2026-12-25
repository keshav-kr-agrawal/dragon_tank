import type { Metadata } from 'next'
import React from 'react'
import ClearPitches from '../../components/ClearPitches'
import { TextPage } from '../../components/SiteShell'
import { CONTACT_EMAIL, serverStatus } from '../site'

export const metadata: Metadata = { title: 'Privacy' }
const VOICE_ENABLED = process.env.NEXT_PUBLIC_VOICE_ENABLED === '1'
export const dynamic = 'force-dynamic'

export default async function PrivacyPage() {
  // Asks the backend, so this page always says what is true for this site
  const status = await serverStatus()
  const kept = status ? status.supabase_ready : null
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
        If you use the microphone beside the text box, your browser turns your speech into text. In some browsers,
        including Chrome, this is done by the browser maker’s online service. We receive only the text.
      </p>
      <p>
        Like most websites, our server and hosting provider see your internet address. We use it to stop one visitor
        from sending too many requests. For that we store only a code made from it, not the address itself.
      </p>

      <h2>What is saved</h2>
      <ul>
        <li>Your last 20 pitches, with your notes and scores, are saved in this browser on this device. Anyone who uses this browser can open them.</li>
        {kept === false ? (
          <li>Our server does not keep your conversations after it has answered, unless you submit one to a class.</li>
        ) : (
          <li>
            Our server {kept ? 'keeps' : 'may keep'} a copy of the conversation, the project facts and the score, under
            a random number. It is not linked to your name, unless you write your name in the pitch.
          </li>
        )}
        <li>There are no advertising or tracking cookies.</li>
      </ul>

      {VOICE_ENABLED && (
        <>
          <h2 id="voice">If you talk to Mira</h2>
          <p>
            A voice call starts only when you press start and allow the microphone. It ends when you press end or leave the
            page, and the microphone is then released. Mira is an AI character and not a real person.
          </p>
          <ul>
            <li>
              Your voice goes to Voqalize, the voice service we use. It turns speech into text and Mira’s answers into sound.
              According to Voqalize, calls are processed and stored in India.
            </li>
            <li>We ask Voqalize not to record the sound. It does keep the text of the call and technical details, such as when it took place.</li>
            <li>The text goes to our server and our AI provider, in the same way as typed text.</li>
            <li>
              During a call our server holds the conversation and your numbers. They expire after a day and are
              deleted when the next call starts, or at once when you delete the pitch on the home page. One cookie, needed for the call to work, shows that the call is yours.
            </li>
          </ul>
          <p>You can always type instead. Then nothing goes to Voqalize.</p>
        </>
      )}

      <h2>If you submit to a class</h2>
      <p>
        Nothing goes to a teacher or organiser unless you press submit. Then they see your team name, your score, the
        Dragons’ votes and what you told the Dragons. They do not see your private notes. This copy stays on our server
        until you withdraw it, or the organiser deletes it or the class.
      </p>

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
