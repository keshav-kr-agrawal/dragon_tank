import React from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { drift, move } from '../animations'
import { CameraPan, clips, CursorAnimation, lookAt, ProductBrowserFrame, ProductScreenCapture, SpotlightFocus } from '../components/ProductBrowserFrame'
import { DialogueBubble } from '../components/DialogueBubble'
import { InvestorBoardroom } from '../components/InvestorBoardroom'
import { ScoreRise } from '../components/ScoreRise'
import { VoiceWaveform } from '../components/VoiceWaveform'
import { color, ease } from '../theme'
import type { Shot } from '../three/boardroom'
import { closeUp, only } from '../three/shots'

const { pitch, term, proof } = clips
/** The Dragon speaks (the film leaves the page and sits in front of him) */
const SPEAKS = { from: 180, to: 392 }
const TERM = 392
const PROOF = 566
const END = 828

// Which frame of each recording the film shows. Typing runs at the speed it was filmed, waiting is a little shorter.
const inPitch = (f: number) => f
const inTerm = (f: number) => interpolate(f, [TERM, 431, 520], [0, term.marks.tap, term.marks.tap + 80], { extrapolateRight: 'clamp' })
const inProof = (f: number) => interpolate(f, [PROOF, 640, 660, 676, 700, 716, 780], [0, proof.marks.sent, proof.marks.reply, proof.marks.reply + 12, proof.marks.done, proof.marks.scoreTab, proof.marks.scoreTab + 60], { extrapolateRight: 'clamp' })

const centre = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })

const speaking = (f: number): Partial<Shot> => {
  const p = (f - SPEAKS.from) / (SPEAKS.to - SPEAKS.from)
  const { camera, target } = closeUp('roaster', 'right', 2.55 - 0.42 * p, -0.12)
  return {
    camera: [camera[0] + drift(f, 2) * 0.012, camera[1] + drift(f, 6) * 0.008, camera[2]], target, fov: 27, lamp: 0.7, painting: 0.4, rim: 1.3, glow: 0.3,
    key: only('roaster', 0.55, 0.02), lean: only('roaster', 0.05 + 0.1 * p), turn: only('roaster', -5 + drift(f, 9, 1.6) * 2)
  }
}

export const PitchDemo: React.FC = () => {
  const f = useCurrentFrame()
  const enter = move(f, -4, 26, 0, 1)
  const backdrop = <AbsoluteFill style={{ background: 'radial-gradient(75% 80% at 50% 30%, #33210f 0%, #16100d 55%, #0a090b 100%)' }} />

  if (f < SPEAKS.from) {
    const view = CameraPan(f, [
      { from: 0, to: 0, view: lookAt(pitch.boxes.inputFull, 1.72, 60, -40) },
      { from: 104, to: 104, view: lookAt(pitch.boxes.inputFull, 1.78, 60, -30) },
      { from: 146, to: 174, view: lookAt(pitch.boxes.reply, 1.5, 120, -46) }
    ])
    const send = centre(pitch.boxes.send)
    return (
      <AbsoluteFill>
        {backdrop}
        <ProductBrowserFrame view={{ ...view, zoom: view.zoom * (0.9 + 0.1 * enter) }} tilt={{ x: (1 - enter) * 16, y: (1 - enter) * -10 }} style={{ opacity: Math.min(1, enter * 1.6) }}
          over={<CursorAnimation path={[{ at: 96, x: send.x - 250, y: send.y - 190 }, { at: pitch.marks.sent - 1, ...send, press: true }]} />}>
          <ProductScreenCapture clip="pitch" at={inPitch(f)} />
        </ProductBrowserFrame>
      </AbsoluteFill>
    )
  }

  if (f < SPEAKS.to) {
    return (
      <AbsoluteFill>
        <InvestorBoardroom shot={speaking} />
        <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(10,9,11,.86) 0%, rgba(10,9,11,.62) 40%, transparent 64%)' }} />
        <DialogueBubble text={'“If a single delivery\ngoes wrong or a customer\nasks for a refund, you are\nlosing money on that order.”'} source="From the reply in the app, word for word. Voiced for this film." from={SPEAKS.from + 3} to={SPEAKS.to} step={8.6} size={78} accent={['losing', 'money']} style={{ left: 110, width: 980 }} />
        <div style={{ position: 'absolute', left: 110, top: 262 }}><VoiceWaveform file="narration/demo-dragon.wav" from={184} /></div>
      </AbsoluteFill>
    )
  }

  if (f < PROOF) {
    const tap = centre(term.boxes.term)
    const view = CameraPan(f, [
      { from: TERM, to: 404, view: lookAt(term.boxes.term, 1.62, 30, 60) },
      { from: 440, to: 476, view: lookAt(term.boxes.notebook, 1.62, -80, -110) },
      { from: 506, to: 566, view: lookAt(term.boxes.notebook, 1.62, -80, 95) }
    ])
    return (
      <AbsoluteFill>
        {backdrop}
        <ProductBrowserFrame view={{ ...view, zoom: view.zoom * (1 + (f - TERM) * 0.0002) }}
          over={<>
            <SpotlightFocus box={term.boxes.term} strength={move(f, 406, 418, 0, 1) - move(f, 434, 446, 0, 1)} pad={9} radius={9} />
            <CursorAnimation path={[{ at: TERM, x: tap.x - 180, y: tap.y + 200 }, { at: 430, x: tap.x + 12, y: tap.y + 4, press: true }]} />
          </>}>
          <ProductScreenCapture clip="term" at={inTerm(f)} />
        </ProductBrowserFrame>
      </AbsoluteFill>
    )
  }

  const send = centre(pitch.boxes.send)
  const tab = centre(proof.boxes.score)
  const view = CameraPan(f, [
    { from: PROOF, to: 624, view: { x: send.x - 260, y: send.y - 110, zoom: 1.68 } },
    { from: 656, to: 690, view: { x: 560, y: 330, zoom: 1.34 } },
    { from: 730, to: END, view: lookAt(proof.boxes.notebook, 1.5, -345, -60) }
  ])
  return (
    <AbsoluteFill>
      {backdrop}
      <ProductBrowserFrame view={view}
        over={<CursorAnimation path={[{ at: 606, x: send.x - 210, y: send.y - 170 }, { at: 639, ...send, press: true }, { at: 715, x: tab.x + 6, y: tab.y + 6, press: true }, { at: 760, x: tab.x + 420, y: tab.y + 420 }]} />}>
        <ProductScreenCapture clip="proof" at={inProof(f)} />
      </ProductBrowserFrame>
      <AbsoluteFill style={{ opacity: move(f, 724, 748, 0, 1), background: 'linear-gradient(90deg, rgba(10,9,11,.96) 0%, rgba(10,9,11,.93) 42%, transparent 56%)' }} />
      <ScoreRise at={730} style={{ left: 110, top: 300 }} />
      <AbsoluteFill style={{ backgroundColor: color.obsidian, opacity: move(f, END - 9, END, 0, 1, ease.in) }} />
    </AbsoluteFill>
  )
}
