import type { DragonId, Shot } from './boardroom'
import { HEAD_Y, seatIndex, seatOf, six } from './boardroom'

type Point = [number, number, number]

/** One Dragon large in the picture, on the given side, with the other side free for words */
export function closeUp(id: DragonId, side: 'left' | 'right', distance = 2.35, height = 0, aside = 0.5): Pick<Shot, 'camera' | 'target'> {
  const { x, z, ry } = seatOf(id)
  const a = (ry * Math.PI) / 180
  const shift = side === 'left' ? aside : -aside
  const right: Point = [Math.cos(a), 0, -Math.sin(a)]
  const at = (d: number, y: number): Point => [x + Math.sin(a) * d + right[0] * shift, y, z + Math.cos(a) * d + right[2] * shift]
  return { camera: at(distance, HEAD_Y - 0.1 + height), target: at(0, HEAD_Y - 0.04) }
}

/** A value for one Dragon and another for the rest */
export const only = (id: DragonId, one: number, rest = 0) => six((i) => (i === seatIndex(id) ? one : rest))
export const mix = (a: Point, b: Point, p: number): Point => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p]
