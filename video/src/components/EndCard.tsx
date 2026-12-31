import React from 'react'
import { useCurrentFrame } from 'remotion'
import { move } from '../animations'
import { color, font } from '../theme'
import { LogoReveal } from './LogoReveal'
import { AnimatedWordReveal } from './type'

/** The last picture: name, promise, address. It holds until the film is over. */
export const EndCard: React.FC<{ at: number; tagline: number; url: string }> = ({ at, tagline, url }) => {
  const frame = useCurrentFrame()
  if (frame < at) return null
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: 60, transform: `scale(${1 + (frame - at) * 0.00012})` }}>
      <LogoReveal at={at} size={236} />
      <AnimatedWordReveal text="Build like a founder. Think like an investor." at={tagline} step={[0, 4, 8, 11, 42, 46, 50, 54]} size={74} weight={600} style={{ marginTop: 44 }} />
      <div style={{ fontFamily: font.body, fontSize: 34, fontWeight: 600, color: color.marigold, marginTop: 40, opacity: move(frame, tagline + 62, tagline + 78, 0, 1) }}>{url}</div>
    </div>
  )
}
