import { interpolate, useCurrentFrame } from 'remotion'
import { ease } from '../theme'

type Easing = (t: number) => number

/** A value that moves once between two frames and holds before and after */
export const move = (frame: number, from: number, to: number, a: number, b: number, easing: Easing = ease.out) =>
  interpolate(frame, [from, to], [a, b], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing })

/** A value that passes through many points. Each stretch is eased by itself. */
export const through = (frame: number, points: [frame: number, value: number][], easing: Easing = ease.camera) => {
  if (frame <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [f1, v1] = points[i]
    const [f0, v0] = points[i - 1]
    if (frame <= f1) return f1 === f0 ? v1 : v0 + (v1 - v0) * easing((frame - f0) / (f1 - f0))
  }
  return points[points.length - 1][1]
}

export const useMove = (from: number, to: number, a: number, b: number, easing?: Easing) => move(useCurrentFrame(), from, to, a, b, easing)

/** Up over `rise` frames at the start, down over `fall` frames before `end` */
export const fadeInOut = (frame: number, start: number, end: number, rise = 10, fall = 10) =>
  Math.min(move(frame, start, start + rise, 0, 1), move(frame, end - fall, end, 1, 0, ease.inOut))

/** The same small wobble every time: a hand-held camera, a lamp that is not quite steady */
export const drift = (frame: number, seed: number, speed = 1) =>
  (Math.sin(frame * 0.021 * speed + seed * 1.7) + 0.6 * Math.sin(frame * 0.047 * speed + seed * 4.1) + 0.3 * Math.sin(frame * 0.09 * speed + seed * 7.3)) / 1.9
