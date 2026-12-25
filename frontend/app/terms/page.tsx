import type { Metadata } from 'next'
import React from 'react'
import { TextPage } from '../../components/SiteShell'
import { CONTACT_EMAIL } from '../site'

export const metadata: Metadata = { title: 'Terms' }

export default function TermsPage() {
  return (
    <TextPage title="Terms">
      <p>By using Dragon Tank you agree to these terms. They are short on purpose.</p>

      <h2>It is for learning</h2>
      <p>
        Dragon Tank helps students practise pitching and find weak points in a project. A score or a vote here is not
        an investment, an offer, a grade, or financial, legal or tax advice. No money changes hands.
      </p>

      <h2>The Dragons are AI characters</h2>
      <p>
        They are inspired by public business personalities. They are not those people, who have not taken part in or
        approved this site and have not said the words you read here. Do not present a reply as a real person’s
        statement.
      </p>

      <h2>AI can be wrong</h2>
      <p>
        Replies can contain mistakes, including about laws, prices and competitors. Check facts before you spend money
        or make a promise because of them.
      </p>

      <h2>Your project stays yours</h2>
      <p>We claim no rights over your idea, your pitch or your report.</p>

      <h2>Use it fairly</h2>
      <ul>
        <li>If you are under 18, use it with permission from a parent, guardian or teacher.</li>
        <li>Do not post illegal or abusive content, or other people’s private details.</li>
        <li>Do not overload the service or use it to resell AI access.</li>
      </ul>
      <p>We may limit or stop the service at any time. Save your report if you want to keep it.</p>

      {CONTACT_EMAIL && (
        <>
          <h2>Contact</h2>
          <p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline underline-offset-4">{CONTACT_EMAIL}</a>
          </p>
        </>
      )}
    </TextPage>
  )
}
