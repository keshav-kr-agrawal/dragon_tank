import React from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { drift, move } from '../animations'
import { InvestorBoardroom } from '../components/InvestorBoardroom'
import { AnimatedWordReveal, KineticTypography } from '../components/type'
import { ease } from '../theme'
import type { DragonId, Shot } from '../three/boardroom'
import { SEAT_ORDER, six } from '../three/boardroom'
import { closeUp, mix, only } from '../three/shots'

/** The lamp comes on, on the first beat of bar two */
const LAMP = 72
/** Six faces look back. Then each of them asks. A cut on every second beat. */
export const QUESTIONS: { from: number; to: number; id: DragonId; side: 'left' | 'right'; text: string }[] = [
  { from: 126, to: 162, id: 'tech', side: 'left', text: 'What makes your startup different?' },
  { from: 162, to: 198, id: 'roaster', side: 'right', text: 'How will you make money?' },
  { from: 198, to: 234, id: 'operator', side: 'left', text: 'What happens when your costs go up?' },
  { from: 234, to: 272, id: 'strategist', side: 'right', text: 'Why should anyone invest in you?' }
]
const HUSH = 272
/** The middle two open first */
const OPEN = { roaster: 0, strategist: 5, marketing: 18, tech: 27, d2c: 36, operator: 44 } as Record<DragonId, number>

const shot = (f: number): Partial<Shot> => {
  const question = QUESTIONS.find((q) => f >= q.from && f < q.to)
  if (question) {
    const p = (f - question.from) / 38
    const { camera, target } = closeUp(question.id, question.side, 2.5 - 0.22 * move(f, question.from, question.to, 0, 1, ease.out) - p * 0.05)
    return {
      camera: [camera[0], camera[1] - 0.1, camera[2]], target, fov: 27, lamp: 0.55, painting: 0.28, rim: 1.35, glow: 0.3,
      key: only(question.id, 0.62, 0.03), lean: only(question.id, 0.05 + 0.05 * p), turn: only(question.id, question.side === 'left' ? 5 : -5)
    }
  }
  const p = f / 324
  // The hand-held dark, then the slow walk toward the table
  const camera = mix([0, 0.98, 6.3], [0, 1.0, 4.9], ease.inOut(Math.min(1, p * 1.15)))
  const flicker = f < LAMP ? 0 : f < LAMP + 2 ? 0.95 : f < LAMP + 5 ? 0.12 : f < LAMP + 7 ? 0.7 : f < LAMP + 9 ? 0.4 : 1
  const after = f >= HUSH ? move(f, HUSH, HUSH + 44, 0.5, 0, ease.inOut) : 1
  const lamp = flicker * after
  const blink = (i: number) => {
    const start = OPEN[SEAT_ORDER[i]]
    const open = start === 0 ? move(f, -6, 8, 0, 1) : move(f, start, start + 9, 0, 1)
    const shut = start === 18 || start === 0 ? Math.max(0, 1 - Math.abs(f - (start === 0 ? 62 : 58)) / 3) : 0
    return open * (1 - shut)
  }
  return {
    camera: [camera[0] + drift(f, 1) * 0.035, camera[1] + drift(f, 2) * 0.02, camera[2]], target: [0, 0.72, -1.6], fov: 29,
    lamp, painting: lamp * 0.55, rim: 0.04 + lamp * 0.95, glow: 1 - 0.75 * lamp, eyes: six(blink), key: six(() => 0.1 * lamp)
  }
}

export const Hook: React.FC = () => {
  const f = useCurrentFrame()
  return (
    <AbsoluteFill>
      <InvestorBoardroom shot={shot} />
      {QUESTIONS.map((q) => (
        <AbsoluteFill key={q.id} style={{ display: f >= q.from && f < q.to ? undefined : 'none', background: `linear-gradient(${q.side === 'left' ? 270 : 90}deg, rgba(10,9,11,.72) 0%, rgba(10,9,11,.45) 38%, transparent 62%)` }} />
      ))}
      {QUESTIONS.map((q) => <KineticTypography key={q.id} text={q.text} from={q.from} to={q.to} side={q.side === 'left' ? 'right' : 'left'} />)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 812 }}>
        <AnimatedWordReveal text="Better to face these questions now." at={HUSH + 4} step={2} size={100} accent={['now']} />
      </div>
    </AbsoluteFill>
  )
}
