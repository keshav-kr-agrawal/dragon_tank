import type { Metadata } from 'next'
import React from 'react'
import ClassReport from '../../components/classes/ClassReport'
import CreateClass from '../../components/classes/CreateClass'
import { SAMPLE_CLASS } from '../../components/classes/sample'
import { TextPage } from '../../components/SiteShell'
import { CONTACT_EMAIL, serverStatus } from '../site'

export const metadata: Metadata = {
  title: 'For colleges and hackathons',
  description: 'Give every team tough, fair questions before demo day, and see which projects have real proof.'
}
export const dynamic = 'force-dynamic'

export default async function ClassesPage() {
  const ready = (await serverStatus())?.classes_ready
  return (
    <TextPage wide>
      <div className="grid gap-12 pb-16 pt-4 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <div>
          <h1 className="font-display text-4xl font-bold leading-[1.06] sm:text-6xl">Know which projects hold up before demo day</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Six AI Dragons question every team, as often as the team wants. You see each project’s score, the proof
            behind it, and what the whole class should work on next.
          </p>
          <ul className="mt-7 max-w-xl space-y-4">
            <li><strong>Every team gets the same rules.</strong> Points need proof, and the limits are fixed in code. A confident speaker gains nothing.</li>
            <li><strong>Nothing to install, no student accounts.</strong> Share one link or a six-letter code.</li>
            <li><strong>Scores cannot be edited by students.</strong> Each verdict is signed by our server.</li>
            <li><strong>You stay the judge.</strong> Use it to prepare your questions, not to replace your marks. AI can be wrong.</li>
          </ul>
        </div>
        <div className="h-fit rounded-2xl border border-line bg-surface p-6 sm:p-7">
          <h2 className="mb-4 font-display text-2xl font-semibold">Make a class</h2>
          {ready ? <CreateClass /> : <p>Classes are not switched on for this site yet.</p>}
          {CONTACT_EMAIL && (
            <p className="mt-6 text-sm text-muted">
              Many teams, or a whole college?{' '}
              <a href={`mailto:${CONTACT_EMAIL}?subject=Dragon%20Tank%20for%20our%20college`} className="font-semibold text-ink underline underline-offset-4">Write to us</a>.
            </p>
          )}
        </div>
      </div>
      <section aria-label="Sample class report" className="border-t border-line pt-12">
        <p className="mb-8 w-fit rounded-md bg-[#FDEFC8] px-3 py-1.5 text-sm font-semibold text-[#6B4700]">Sample with invented teams. This is what you will see.</p>
        <ClassReport data={SAMPLE_CLASS} />
      </section>
    </TextPage>
  )
}
