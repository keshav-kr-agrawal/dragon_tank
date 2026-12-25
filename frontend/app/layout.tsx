import type { Metadata, Viewport } from 'next'
import { Anek_Latin, Plus_Jakarta_Sans } from 'next/font/google'
import { SITE_URL } from './site'
import './globals.css'

const display = Anek_Latin({ subsets: ['latin', 'latin-ext'], variable: '--font-display', display: 'swap' })
const sans = Plus_Jakarta_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-sans', display: 'swap' })

const title = 'Dragon Tank: honest feedback on your student project'
const description =
  'Pitch your college project to six AI Dragons. See what is weak, understand every business word, and leave with tests you can run this week.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: '%s | Dragon Tank' },
  description,
  applicationName: 'Dragon Tank',
  openGraph: { title, description, siteName: 'Dragon Tank', type: 'website', locale: 'en_IN' },
  twitter: { card: 'summary_large_image', title, description }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFFFF'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable}`} data-scroll-behavior="smooth">
      <body className="bg-white font-sans text-ink antialiased">{children}</body>
    </html>
  )
}
