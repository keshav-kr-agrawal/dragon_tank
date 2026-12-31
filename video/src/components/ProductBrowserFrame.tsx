import React from 'react'
import { Img, staticFile, useCurrentFrame } from 'remotion'
import captures from '../data/captures.json'
import { through } from '../animations'
import { color, ease } from '../theme'

type Clip = { frames: number[]; boxes: Record<string, { x: number; y: number; w: number; h: number }>; marks: Record<string, number> }
export const clips = captures.clips as unknown as Record<string, Clip>
export const VIEW = captures.viewport as { width: number; height: number }

/** The running product, frame for frame. `at` is the frame inside the recording. */
export const ProductScreenCapture: React.FC<{ clip: string; at: number }> = ({ clip, at }) => {
  const { frames } = clips[clip]
  const n = frames[Math.max(0, Math.min(frames.length - 1, Math.round(at)))]
  return <Img src={staticFile(`captures/${clip}/${String(n).padStart(4, '0')}.jpg`)} style={{ width: '100%', height: '100%', display: 'block' }} />
}

export interface View {
  /** The point of the page in the middle of the picture, and how large the page is shown (1 = as captured) */
  x: number
  y: number
  zoom: number
}

/** A camera over a page: moves between views, each held until the next begins */
export const CameraPan = (frame: number, keys: { from: number; to: number; view: View }[]): View => {
  const at = (pick: (v: View) => number) =>
    through(frame, keys.flatMap(({ from, to, view }): [number, number][] => [[from, pick(view)], [to, pick(view)]]), ease.camera)
  return { x: at((v) => v.x), y: at((v) => v.y), zoom: Math.exp(at((v) => Math.log(v.zoom))) }
}

/** A view that frames one part of the page */
export const lookAt = (box: { x: number; y: number; w: number; h: number }, zoom: number, dx = 0, dy = 0): View => ({ x: box.x + box.w / 2 + dx, y: box.y + box.h / 2 + dy, zoom })

/** A plain window, so the product looks like what it is: a page in a browser */
export const ProductBrowserFrame: React.FC<{
  children: React.ReactNode
  view: View
  tilt?: { x: number; y: number }
  style?: React.CSSProperties
  /** Drawn over the page and moved with it: the cursor, a spotlight */
  over?: React.ReactNode
  floor?: boolean
}> = ({ children, view, tilt = { x: 0, y: 0 }, style, over, floor = true }) => (
  <div style={{ position: 'absolute', inset: 0, perspective: 2400, ...style }}>
    <div
      style={{
        position: 'absolute', width: VIEW.width, height: VIEW.height, left: 960, top: 500, transformOrigin: '0 0', transformStyle: 'preserve-3d',
        transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${view.zoom}) translate(${-view.x}px, ${-view.y}px)`
      }}
    >
      <div style={{ position: 'absolute', left: 0, right: 0, top: -34, bottom: 0, borderRadius: 12, overflow: 'hidden', backgroundColor: '#26242A', boxShadow: `0 0 0 1px ${color.hairline}, 0 50px 130px rgba(0,0,0,.65)` }}>
        <div style={{ height: 34, display: 'flex', alignItems: 'center', gap: 7, paddingLeft: 14 }}>
          {[0, 1, 2].map((i) => <span key={i} style={{ width: 10, height: 10, borderRadius: 9, backgroundColor: 'rgba(244,238,227,.22)' }} />)}
        </div>
        <div style={{ height: VIEW.height, backgroundColor: '#fff' }}>{children}</div>
      </div>
      {over}
    </div>
    {/* A shadow under the page, where the subtitles stand */}
    {floor && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 230, background: 'linear-gradient(180deg, transparent 0%, rgba(10,9,11,.9) 52%, #0a090b 100%)' }} />}
  </div>
)

/** The pointer. It travels in a slight arc and dips when it presses. Coordinates are those of the page. */
export const CursorAnimation: React.FC<{ path: { at: number; x: number; y: number; press?: boolean }[]; size?: number }> = ({ path, size = 25 }) => {
  const frame = useCurrentFrame()
  const travel = 16
  const keys = (pick: (p: { x: number; y: number }) => number) => path.flatMap((p, i): [number, number][] => (i ? [[Math.max(path[i - 1].at + 1, p.at - travel), pick(path[i - 1])], [p.at, pick(p)]] : [[p.at, pick(p)]]))
  if (frame < path[0].at) return null
  const x = through(frame, keys((p) => p.x), ease.inOut)
  const y = through(frame, keys((p) => p.y), ease.camera)
  const press = path.find((p) => p.press && frame >= p.at && frame < p.at + 9)
  const dip = press ? Math.sin(((frame - press.at) / 9) * Math.PI) : 0
  return (
    <>
      {press && <span style={{ position: 'absolute', left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 44, border: '2.5px solid #17191E', opacity: 0.5 * (1 - (frame - press.at) / 9), transform: `scale(${0.35 + (frame - press.at) / 11})` }} />}
      <svg width={size} height={size * 1.3} viewBox="0 0 20 26" style={{ position: 'absolute', left: x, top: y, transform: `scale(${1 - dip * 0.16})`, transformOrigin: '0 0', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' }}>
        <path d="M1 1 L1 20 L5.8 15.6 L9 23.4 L12.6 21.9 L9.4 14.4 L16 14 Z" fill="#17191E" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </>
  )
}

/** Dims everything on the page but one part */
export const SpotlightFocus: React.FC<{ box: { x: number; y: number; w: number; h: number }; strength: number; pad?: number; radius?: number }> = ({ box, strength, pad = 10, radius = 14 }) =>
  strength <= 0 ? null : (
    <div style={{ position: 'absolute', left: 0, top: 0, width: VIEW.width, height: VIEW.height, overflow: 'hidden', pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2, borderRadius: radius, boxShadow: `0 0 0 3000px rgba(16,15,18,${0.5 * strength})` }} />
    </div>
  )
