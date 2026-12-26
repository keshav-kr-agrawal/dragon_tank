import type { Metadata } from 'next'
import React from 'react'
import JoinClass from '../../../components/classes/JoinClass'
import { TextPage } from '../../../components/SiteShell'

export const metadata: Metadata = { title: 'Join a class', robots: { index: false } }

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  return <TextPage><JoinClass code={(await params).code} /></TextPage>
}
