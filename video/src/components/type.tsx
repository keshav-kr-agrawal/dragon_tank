import React from 'react'
import { useCurrentFrame } from 'remotion'
import { move } from '../animations'
import { color, ease, font } from '../theme'

interface TextProps {
  text: string
  /** Frame the first word arrives */
  at?: number
  /** Frames between words, or the exact frame of each word, so type can follow the voice */
  step?: number | number[]
  /** Frame it leaves. Left out: it stays. */
  out?: number
  size?: number
  weight?: number
  tint?: string
  /** Words painted in marigold */
  accent?: string[]
  align?: 'left' | 'center'
  style?: React.CSSProperties
}

const bare = (w: string) => w.toLowerCase().replace(/[^a-z0-9₹%]/g, '')

/** Each word rises out of a soft blur. `\n` starts a new line. */
export const AnimatedWordReveal: React.FC<TextProps> = ({
  text, at = 0, step = 3, out, size = 96, weight = 700, tint = color.paper, accent = [], align = 'center', style
}) => {
  const frame = useCurrentFrame()
  const gone = out === undefined ? 0 : move(frame, out, out + 9, 0, 1, ease.in)
  if (gone === 1) return null
  let index = 0
  return (
    <div
      style={{
        fontFamily: font.display, fontSize: size, fontWeight: weight, lineHeight: 1.04, letterSpacing: '-0.018em', color: tint, textAlign: align,
        opacity: 1 - gone, transform: `translateY(${-gone * size * 0.16}px)`, filter: gone ? `blur(${gone * 10}px)` : undefined, ...style
      }}
    >
      {text.split('\n').map((line, l) => (
        <div key={l}>
          {line.split(' ').map((word, w) => {
            const start = Array.isArray(step) ? at + (step[index] ?? step[step.length - 1]) : at + index * step
            index++
            const p = move(frame, start, start + 17, 0, 1)
            return (
              <React.Fragment key={w}>
                {w > 0 && ' '}
                <span
                  style={{
                    display: 'inline-block', opacity: Math.min(1, p * 1.25), transform: `translateY(${(1 - p) * size * 0.36}px)`,
                    filter: p < 0.98 ? `blur(${(1 - p) * size * 0.11}px)` : undefined, color: accent.some((a) => bare(a) === bare(word)) ? color.marigold : undefined
                  }}
                >
                  {word}
                </span>
              </React.Fragment>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** One line that owns the screen. The camera keeps creeping toward it, so it is never a slide. */
export const CinematicTitle: React.FC<TextProps & { hold?: number; y?: number }> = ({ hold = 90, y = 0, at = 0, ...rest }) => {
  const frame = useCurrentFrame()
  const push = 1 + 0.035 * Math.max(0, (frame - at) / hold)
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', transform: `translateY(${y}px) scale(${push})` }}>
      <AnimatedWordReveal at={at} {...rest} />
    </div>
  )
}

/** A question that lands with the cut: already there on its first frame, still settling */
export const KineticTypography: React.FC<{ text: string; from: number; to: number; side: 'left' | 'right'; size?: number; y?: number }> = ({ text, from, to, side, size = 118, y = 0 }) => {
  const frame = useCurrentFrame()
  if (frame < from || frame >= to) return null
  const p = move(frame, from, from + 14, 0, 1)
  return (
    <div
      style={{
        position: 'absolute', top: '50%', [side]: 110, width: 900, transform: `translateY(-50%) translateY(${y}px) scale(${1.07 - 0.07 * p + (frame - from) * 0.0006})`,
        transformOrigin: side === 'left' ? '0 50%' : '100% 50%', textAlign: side, fontFamily: font.display, fontSize: size, fontWeight: 700, lineHeight: 1.0,
        letterSpacing: `${-0.02 + (1 - p) * 0.02}em`, color: color.paper, textShadow: '0 4px 50px rgba(0,0,0,.7)'
      }}
    >
      {text}
    </div>
  )
}

/** Small print that says what a picture is */
export const Label: React.FC<{ children: React.ReactNode; opacity?: number; style?: React.CSSProperties }> = ({ children, opacity = 1, style }) => (
  <div style={{ fontFamily: font.body, fontSize: 25, fontWeight: 500, color: color.dim, opacity, ...style }}>{children}</div>
)
