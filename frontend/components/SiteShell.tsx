import Link from 'next/link'
import React from 'react'
import { CONTACT_EMAIL } from '../app/site'
import DragonFace from './pitch/DragonFace'

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-display text-xl font-bold">
      <DragonFace id="roaster" size={30} /> Dragon Tank
    </span>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line text-sm text-muted">
      <div className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 text-ink">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 font-semibold">
            <Link href="/classes" className="py-2 hover:underline">For colleges</Link>
            <Link href="/privacy" className="py-2 hover:underline">Privacy</Link>
            <Link href="/terms" className="py-2 hover:underline">Terms</Link>
            {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="py-2 hover:underline">Contact</a>}
          </nav>
        </div>
        <p className="mt-5 max-w-3xl leading-relaxed">
          Dragon Tank is a learning tool. The Dragons are AI characters inspired by public business personalities. They
          are not the real people, who have not taken part in or approved this site. No real investment is offered.
        </p>
      </div>
    </footer>
  )
}

/** Frame for plain text pages: privacy, terms, not found */
export function TextPage({ title, wide, children }: { title?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-2.5">
          <Link href="/" aria-label="Dragon Tank home"><Logo /></Link>
          <Link href="/?view=pitch" className="btn-secondary !px-4 !py-2.5 !text-sm">Start pitching</Link>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-5 text-base leading-relaxed ${wide ? 'max-w-6xl py-10' : 'prose-page max-w-2xl py-14'}`}>
        {title && <h1 className="font-display text-4xl font-bold">{title}</h1>}
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
