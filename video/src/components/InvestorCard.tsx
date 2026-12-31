import React from 'react'
import { useCurrentFrame } from 'remotion'
import { move } from '../animations'
import { color, ease, font } from '../theme'

/** What one Dragon tests and the question behind it, in the app's own words */
export const InvestorCard: React.FC<{ tests: string; asks: string; from: number; to: number }> = ({ tests, asks, from, to }) => {
  const frame = useCurrentFrame()
  if (frame < from || frame >= to) return null
  const p = move(frame, from, from + 13, 0, 1)
  const q = move(frame, from + 3, from + 18, 0, 1)
  const out = move(frame, to - 5, to, 0, 1, ease.in)
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', color: color.paper, opacity: 1 - out, textShadow: '0 2px 40px rgba(0,0,0,.8)' }}>
      <div style={{ fontFamily: font.display, fontWeight: 700, fontSize: 148, lineHeight: 0.96, letterSpacing: '-0.025em', transform: `translateX(${(1 - p) * 90 - out * 60}px)`, opacity: p, filter: p < 0.97 ? `blur(${(1 - p) * 12}px)` : undefined }}>{tests}</div>
      <div style={{ fontFamily: font.body, fontWeight: 500, fontSize: 45, marginTop: 14, color: '#E9DCC4', transform: `translateX(${(1 - q) * 60 - out * 40}px)`, opacity: q }}>{asks}</div>
    </div>
  )
}
