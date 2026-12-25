import type { Metadata } from 'next'
import React from 'react'
import ClassRoom from '../../../components/classes/ClassRoom'
import { TextPage } from '../../../components/SiteShell'

export const metadata: Metadata = { title: 'Class', robots: { index: false } }

export default async function ClassPage({ params }: { params: Promise<{ code: string }> }) {
  return <TextPage wide><ClassRoom code={(await params).code} /></TextPage>
}
