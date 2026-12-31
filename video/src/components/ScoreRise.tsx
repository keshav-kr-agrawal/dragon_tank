import React from 'react'
import { useCurrentFrame } from 'remotion'
import { first, second } from '../data/session'
import { move } from '../animations'
import { color, ease, font } from '../theme'

/** Counts from one number the product gave to the next */
export const FinancialCounter: React.FC<{ from: number; to: number; at: number; frames?: number; format?: (n: number) => string; style?: React.CSSProperties }> = ({ from, to, at, frames = 34, format = (n) => Math.round(n).toLocaleString('en-IN'), style }) => (
  <span style={{ fontVariantNumeric: 'tabular-nums', ...style }}>{format(move(useCurrentFrame(), at, at + frames, from, to, ease.inOut))}</span>
)

/** The score before the proof, and after it */
export const ScoreRise: React.FC<{ at: number; style?: React.CSSProperties }> = ({ at, style }) => {
  const frame = useCurrentFrame()
  const p = move(frame, at, at + 18, 0, 1)
  if (frame < at) return null
  const bar = move(frame, at + 8, at + 42, first.assessment.score, second.assessment.score, ease.inOut)
  return (
    <div style={{ position: 'absolute', width: 700, opacity: p, transform: `translateY(${(1 - p) * 34}px)`, color: color.paper, ...style }}>
      <div style={{ fontFamily: font.body, fontSize: 32, fontWeight: 600, color: color.dim }}>Score, after proof</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 18, fontFamily: font.display, fontWeight: 700, lineHeight: 0.95 }}>
        <FinancialCounter from={first.assessment.score} to={second.assessment.score} at={at + 8} style={{ fontSize: 300, letterSpacing: '-0.04em' }} />
        <span style={{ fontSize: 62, color: color.dim }}>/ 100</span>
      </div>
      <div style={{ height: 10, borderRadius: 9, backgroundColor: 'rgba(244,238,227,.14)', marginTop: 6, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${bar}%`, borderRadius: 9, backgroundColor: color.marigold }} />
      </div>
      <div style={{ fontFamily: font.body, fontSize: 32, fontWeight: 500, marginTop: 26, color: color.dim }}>It was {first.assessment.score} when all we had was friends’ praise.</div>
    </div>
  )
}
