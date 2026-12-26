'use client'

import React from 'react'
import ClassReport from './ClassReport'
import { SAMPLE_CLASS, sampleReport } from './sample'

export default function SampleClass() {
  return <ClassReport data={SAMPLE_CLASS} loadTeam={sampleReport} />
}
