import React from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { drift, move } from '../animations'
import { EndCard } from '../components/EndCard'
import { InvestorBoardroom } from '../components/InvestorBoardroom'
import { AnimatedWordReveal } from '../components/type'
import { ease } from '../theme'
import type { Shot } from '../three/boardroom'
import { six } from '../three/boardroom'
import { mix } from '../three/shots'

const LOGO = 144 // the third bar
export const URL = 'github.com/keshav-kr-agrawal/dragon_tank'

/** The room from the first shot, warm now. They are still judging. This time they like what they hear. */
const shot = (f: number): Partial<Shot> => {
  const p = move(f, -20, 200, 0, 1, ease.out)
  const camera = mix([0, 0.92, 3.5], [0, 1.24, 5.7], p)
  const dim = move(f, LOGO - 8, LOGO + 24, 1, 0.3, ease.inOut)
  const smile = six((i) => (f > 26 + [30, 14, 0, 6, 20, 38][i] ? 1 : 0))
  return {
    camera: [drift(f, 1, 0.7) * 0.03, camera[1], camera[2]], target: [0, 0.66, -1.6], fov: 35, lamp: 1.05 * dim, painting: 0.95 * dim, rim: 1.1 * dim,
    glow: 0.25 * dim, key: six(() => 0.42 * dim), pleased: smile, lean: six((i) => 0.04 * smile[i])
  }
}

export const Finale: React.FC = () => {
  const f = useCurrentFrame()
  const veil = move(f, LOGO - 10, LOGO + 20, 0, 1, ease.inOut)
  return (
    <AbsoluteFill style={{ backgroundColor: '#0A090B' }}>
      <AbsoluteFill style={{ filter: veil ? `blur(${veil * 9}px)` : undefined, transform: `scale(${1 + veil * 0.03})` }}>
        <InvestorBoardroom shot={shot} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 48%, rgba(10,9,11,.75) 82%)', opacity: 1 - veil }} />
      <AbsoluteFill style={{ backgroundColor: '#0A090B', opacity: veil * 0.42 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 730 }}>
        <AnimatedWordReveal text="Don’t just pitch." at={8} step={5} out={64} size={150} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 730 }}>
        <AnimatedWordReveal text="Prove your thinking." at={80} step={6} out={LOGO - 9} size={150} accent={['Prove']} />
      </div>
      <EndCard at={LOGO} tagline={214} url={URL} />
      <AbsoluteFill style={{ backgroundColor: '#000', opacity: move(f, 384, 396, 0, 1, ease.inOut) }} />
    </AbsoluteFill>
  )
}
