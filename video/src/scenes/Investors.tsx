import React from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { DRAGON_FOCUS } from '../../../frontend/components/pitch/dragons'
import { drift, fadeInOut, move, through } from '../animations'
import { InvestorBoardroom } from '../components/InvestorBoardroom'
import { InvestorCard } from '../components/InvestorCard'
import { Label } from '../components/type'
import { ease } from '../theme'
import type { Shot } from '../three/boardroom'
import { HEAD_Y, SEAT_ORDER, seatOf, six } from '../three/boardroom'

/** One word every 45 frames, in the order they sit, so a single camera move can meet all six */
export const NAMED = [198, 243, 288, 333, 378, 423]
const END = 504

const shot = (f: number): Partial<Shot> => {
  // First along the table, low, past every face. Then to the first chair, and from chair to chair.
  const along = move(f, 0, 196, 0, 1, ease.inOut)
  const lift = move(f, 150, 200, 0, 1, ease.camera)
  const stops = NAMED.map((n, i): [number, number] => [n + 9, i])
  const seat = through(f, stops.flatMap(([n, i]): [number, number][] => [[n - 19, i === 0 ? 0 : i - 1], [n, i]]), ease.camera)
  const place = (pick: 'x' | 'z' | 'ry') => {
    const i = Math.floor(Math.min(seat, 4.999))
    const [a, b] = [seatOf(SEAT_ORDER[i])[pick], seatOf(SEAT_ORDER[i + 1])[pick]]
    return a + (b - a) * (seat - i)
  }
  const a = (place('ry') * Math.PI) / 180
  const distance = 3.0 - (f - 198) * 0.0009
  const near: Shot['camera'] = [place('x') + Math.sin(a) * distance, HEAD_Y - 0.02, place('z') + Math.cos(a) * distance]
  const nearTarget: Shot['target'] = [place('x'), HEAD_Y - 0.31, place('z')]
  const far: Shot['camera'] = [3.1 - 5.6 * along, 0.5 + 0.22 * along, 1.75 + 0.5 * Math.sin(along * Math.PI)]
  const farTarget: Shot['target'] = [0.6 - 1.7 * along, 0.76, -1.8]
  const m = (p: number, q: number) => p + (q - p) * lift
  const lit = six((i) => {
    const on = move(f, NAMED[i] - 3, NAMED[i] + 5, 0, 1)
    const off = i === 5 ? 0 : move(f, NAMED[i + 1] - 6, NAMED[i + 1] + 12, 0, 1)
    return on * (1 - off)
  })
  const naming = move(f, 180, 200, 0, 1)
  return {
    camera: [m(far[0], near[0]), m(far[1], near[1]) + drift(f, 3) * 0.008, m(far[2], near[2])], target: [m(farTarget[0], nearTarget[0]), m(farTarget[1], nearTarget[1]), m(farTarget[2], nearTarget[2])],
    fov: 31 - 1 * lift, lamp: 1 - naming * 0.62, painting: 0.75 - naming * 0.5, rim: 1.1, glow: 0.25,
    key: six((i) => 0.16 * (1 - naming) + 0.02 + lit[i] * 0.75), lean: six((i) => lit[i] * 0.12), turn: six((i) => (1 - naming) * (far[0] * 6 - SEAT_ORDER.length + i * 0.4) * 0.8)
  }
}

export const Investors: React.FC = () => {
  const f = useCurrentFrame()
  return (
    <AbsoluteFill>
      <InvestorBoardroom shot={shot} />
      <AbsoluteFill style={{ opacity: move(f, 184, 204, 0, 1), background: 'linear-gradient(180deg, transparent 50%, rgba(10,9,11,.82) 78%, rgba(10,9,11,.95) 100%)' }} />
      {SEAT_ORDER.map((id, i) => <InvestorCard key={id} {...DRAGON_FOCUS[id]} from={NAMED[i]} to={NAMED[i + 1] ?? END + 20} />)}
      <AbsoluteFill style={{ opacity: fadeInOut(f, 96, 190), background: 'linear-gradient(180deg, rgba(10,9,11,.8) 0%, transparent 20%)' }} />
      <Label opacity={fadeInOut(f, 96, 190)} style={{ position: 'absolute', left: 0, right: 0, textAlign: 'center', top: 52, color: '#F4EEE3' }}>The Dragons are AI characters, not real people.</Label>
      <AbsoluteFill style={{ backgroundColor: '#0A090B', opacity: move(f, END - 12, END, 0, 1, ease.in) }} />
    </AbsoluteFill>
  )
}
