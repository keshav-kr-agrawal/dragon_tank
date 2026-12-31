import React from 'react'
import { useCurrentFrame } from 'remotion'
import { fadeInOut } from '../animations'
import { color, font } from '../theme'
import { AnimatedWordReveal } from './type'

/** Words that somebody in the film says, with where they come from underneath */
export const DialogueBubble: React.FC<{ text: string; source: string; from: number; to: number; step: number | number[]; accent?: string[]; style?: React.CSSProperties }> = ({ text, source, from, to, step, accent, style }) => {
  const frame = useCurrentFrame()
  if (frame < from || frame >= to) return null
  return (
    <div style={{ position: 'absolute', top: '50%', transform: 'translateY(-54%)', width: 900, ...style }}>
      <AnimatedWordReveal text={text} at={from} step={step} align="left" size={86} accent={accent} />
      <div style={{ fontFamily: font.body, fontSize: 27, fontWeight: 500, color: color.dim, marginTop: 34, opacity: fadeInOut(frame, from + 16, to, 14, 8) }}>{source}</div>
    </div>
  )
}
