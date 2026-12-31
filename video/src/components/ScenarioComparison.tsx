import React from 'react'
import { useCurrentFrame } from 'remotion'
import { move } from '../animations'
import { color, ease, font } from '../theme'
import { AnimatedWordReveal } from './type'

/** The same founder on two sides of one line. Left: what they came with. Right: what they can now defend. */
export const ScenarioComparison: React.FC<{ at: number; before: string; after: { value: string; means: string }[]; times: number[]; behind: React.ReactNode }> = ({ at, before, after, times, behind }) => {
  const frame = useCurrentFrame()
  if (frame < at) return null
  const open = move(frame, at, at + 26, 0, 1, ease.camera)
  const wide = move(frame, times[0] - 14, times[0] + 14, 0, 1, ease.camera)
  const edge = 1920 - 900 * open - 260 * wide // where the line stands
  const heading: React.CSSProperties = { fontFamily: font.body, fontSize: 34, fontWeight: 600, marginBottom: 30 }
  return (
    <div style={{ position: 'absolute', inset: 0, backgroundColor: '#1B1A1D', color: color.paper }}>
      <div style={{ position: 'absolute', left: 110, top: 300, width: 700, opacity: 1 - 0.45 * wide, transform: `translateX(${-wide * 30}px)` }}>
        <div style={{ ...heading, color: color.dim }}>Before</div>
        <AnimatedWordReveal text={before} at={at + 8} step={2} size={88} weight={600} align="left" tint="#B9B4AC" style={{ maxWidth: 640 - wide * 30 }} />
      </div>
      <div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${edge}px)`, backgroundColor: '#170f0a' }}>
        {behind}
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, rgba(23,15,10,.96) ${edge}px, rgba(23,15,10,.8) ${edge + 420}px, transparent ${edge + 860}px)` }} />
        <div style={{ position: 'absolute', left: edge + 90, top: 190, width: 1050 }}>
          <div style={{ ...heading, color: color.marigold, opacity: open, marginBottom: 14 }}>After</div>
          {after.map((a, i) => {
            const p = move(frame, times[i], times[i] + 18, 0, 1)
            return (
              <div key={a.means} style={{ opacity: p, transform: `translateY(${(1 - p) * 40}px)`, filter: p < 0.97 ? `blur(${(1 - p) * 10}px)` : undefined, marginBottom: 24 }}>
                <div style={{ fontFamily: font.display, fontWeight: 700, fontSize: 138, lineHeight: 0.98, letterSpacing: '-0.025em' }}>{a.value}</div>
                <div style={{ fontFamily: font.body, fontWeight: 500, fontSize: 38, color: '#EBD9BC' }}>{a.means}</div>
              </div>
            )
          })}
        </div>
      </div>
      <div style={{ position: 'absolute', left: edge - 2, top: 0, bottom: 0, width: 4, background: `linear-gradient(180deg, transparent, ${color.lamp} 30%, #fff0d2 50%, ${color.lamp} 70%, transparent)`, boxShadow: '0 0 36px 4px rgba(255,178,87,.45)' }} />
    </div>
  )
}
