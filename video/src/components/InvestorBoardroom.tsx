import React, { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { AbsoluteFill, staticFile, useCurrentFrame, useDelayRender } from 'remotion'
import { BASE_SHOT, Boardroom, Shot } from '../three/boardroom'
import { color, HEIGHT, WIDTH } from '../theme'

/** One room for the whole film. Building it takes seconds, so every scene films in the same one. */
let room: { ready: Promise<Boardroom>; canvas: HTMLCanvasElement } | undefined
let loaded: Boardroom | undefined
const theRoom = () => {
  if (!room) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(WIDTH * window.devicePixelRatio)
    canvas.height = Math.round(HEIGHT * window.devicePixelRatio)
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    const boardroom = new Boardroom(canvas, canvas.width, canvas.height)
    room = { canvas, ready: boardroom.load((p) => staticFile(p)).then(() => (loaded = boardroom)) }
  }
  return room
}

const hasWebGL = () => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

/** The boardroom, filmed by `shot(frame)` */
export const InvestorBoardroom: React.FC<{ shot: (frame: number) => Partial<Shot> }> = ({ shot }) => {
  const frame = useCurrentFrame()
  const holder = useRef<HTMLDivElement>(null)
  const { delayRender, continueRender, cancelRender } = useDelayRender()
  const [ready, setReady] = useState(() => loaded !== undefined)
  const [possible] = useState(hasWebGL)

  const draw = useCallback(() => loaded?.render({ ...BASE_SHOT, ...shot(frame) }), [frame, shot])

  useLayoutEffect(() => {
    if (!possible || !holder.current) return
    const { canvas, ready: promise } = theRoom()
    holder.current.appendChild(canvas)
    if (loaded) return
    const handle = delayRender('Opening the boardroom')
    promise.then(() => (setReady(true), continueRender(handle)), cancelRender)
  }, [possible, delayRender, continueRender, cancelRender])

  useLayoutEffect(() => {
    if (ready) draw()
  }, [ready, draw])

  return (
    <AbsoluteFill style={{ backgroundColor: color.obsidian }}>
      {/* No WebGL: the light of the room without the room, so every word in the film still works */}
      {possible ? <div ref={holder} style={{ position: 'absolute', inset: 0 }} /> : <AbsoluteFill style={{ background: 'radial-gradient(60% 50% at 50% 62%, #6b3a12 0%, #1d120b 55%, #0a090b 100%)' }} />}
    </AbsoluteFill>
  )
}
