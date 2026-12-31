import React from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { drift, move } from '../animations'
import { CinematicTitle } from '../components/type'
import { color, ease, font } from '../theme'

interface Card {
  praise: string
  hides: string
  blank: string
  x: number
  y: number
  z: number
  /** Frame the praise arrives */
  at: number
  /** 0 = costs, 1 = risks, 2 = questions: the three things the voice names */
  wave: 0 | 1 | 2
}

// What friends say on the front. On the back, what they did not ask.
const CARDS: Card[] = [
  { praise: 'Great idea!', hides: 'Delivery at midnight', blank: '₹ ?', x: -400, y: -130, z: 40, at: -8, wave: 0 },
  { praise: 'I would totally use this', hides: 'Is it allowed after 11 pm?', blank: 'Nobody checked', x: 400, y: -330, z: -120, at: 2, wave: 1 },
  { praise: 'This is going to be huge', hides: 'How many will really pay?', blank: 'A guess', x: 430, y: 40, z: 60, at: 9, wave: 2 },
  { praise: 'So cool', hides: 'Packaging', blank: '₹ ?', x: -820, y: 70, z: -160, at: 15, wave: 0 },
  { praise: 'You will be rich', hides: 'Orders to break even', blank: 'Not known', x: -330, y: 235, z: 60, at: 21, wave: 2 },
  { praise: 'Love it', hides: 'Someone copies it', blank: 'No plan', x: 760, y: -150, z: -60, at: 26, wave: 1 },
  { praise: 'How has nobody done this?', hides: 'Refunds and wasted food', blank: '₹ ?', x: -640, y: -390, z: -220, at: 31, wave: 0 },
  { praise: 'Genius', hides: 'Who orders twice?', blank: 'Never asked', x: -70, y: -120, z: -260, at: 36, wave: 2 },
  { praise: 'Can I invest?', hides: 'The cook quits', blank: 'No plan', x: 735, y: 262, z: -140, at: 41, wave: 1 },
  { praise: 'Just launch it', hides: 'Cost of one new customer', blank: '₹ ?', x: 210, y: 345, z: -200, at: 46, wave: 0 }
]
const WAVES = [122, 161, 209] // "The costs", "The risks", "The questions"
const FOLD = 262

export const Problem: React.FC = () => {
  const f = useCurrentFrame()
  // At "They won't tell you what's weak" the warmth leaves the picture
  const cold = move(f, 70, 118, 0, 1, ease.inOut)
  const back = move(f, 196, 222, 0, 1, ease.inOut)
  const fold = move(f, FOLD, 288, 0, 1, ease.in)
  return (
    <AbsoluteFill style={{ backgroundColor: color.obsidian }}>
      <AbsoluteFill style={{ background: 'radial-gradient(70% 75% at 50% 45%, #53330f 0%, #1c130d 55%, #0a090b 100%)', opacity: 1 - cold * 0.86 }} />
      <AbsoluteFill style={{ perspective: 1500, transform: `scaleY(${1 - fold})`, opacity: 1 - back * 0.72 }}>
        <div style={{ position: 'absolute', left: 960, top: 500, transformStyle: 'preserve-3d', transform: `translate3d(${drift(f, 3) * 12}px, ${drift(f, 5) * 8}px, ${f * 0.75 - back * 260}px) rotateY(${drift(f, 7, 0.6) * 2.2}deg)`, filter: back ? `blur(${back * 7}px)` : undefined }}>
          {CARDS.map((c, i) => {
            const order = CARDS.filter((o, j) => o.wave === c.wave && j < i).length
            const enter = move(f, c.at, c.at + 16, 0, 1)
            const start = WAVES[c.wave] + order * 7
            const turn = move(f, start, start + 15, 0, 180, ease.inOut)
            const front = turn < 90
            return (
              <div
                key={c.praise}
                style={{
                  position: 'absolute', whiteSpace: 'nowrap', opacity: enter, padding: front ? '20px 34px 22px' : '20px 32px 22px', borderRadius: front ? 34 : 14, borderBottomLeftRadius: front ? 8 : 14,
                  transform: `translate3d(${c.x}px, ${c.y + (1 - enter) * 60}px, ${c.z}px) translate(-50%, -50%) scale(${0.82 + 0.18 * enter}) rotateX(${front ? turn : turn - 180}deg)`,
                  fontFamily: font.body, fontSize: 56, fontWeight: 600, color: front ? color.ink : color.paper,
                  backgroundColor: front ? '#F3E7D2' : '#1E1B1E', filter: front ? `brightness(${1 - cold * 0.35})` : undefined, boxShadow: front ? '0 24px 60px rgba(0,0,0,.4)' : `0 0 0 1.5px ${color.hairline}, 0 24px 60px rgba(0,0,0,.5)`
                }}
              >
                {front ? c.praise : (<><div style={{ fontSize: 36, fontWeight: 500, color: color.dim }}>{c.hides}</div><div style={{ color: color.loss, fontFamily: font.display, fontWeight: 700, fontSize: 60, lineHeight: 1.05 }}>{c.blank}</div></>)}
              </div>
            )
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: back * 0.55 * (1 - fold), background: 'radial-gradient(60% 45% at 50% 46%, #0a090b 30%, transparent 100%)' }} />
      <div style={{ transform: `scaleY(${1 - fold})`, transformOrigin: '50% 50%', position: 'absolute', inset: 0 }}>
        <CinematicTitle text={'Great ideas need more\nthan encouragement.'} at={198} step={3} size={134} hold={90} y={-40} accent={['more']} />
      </div>
      {/* Everything folds into one line of light, which opens again as the product */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 538, height: 4, transform: `scaleX(${fold ** 2})`, background: `linear-gradient(90deg, transparent, ${color.lamp} 25%, #fff3dc 50%, ${color.lamp} 75%, transparent)`, opacity: fold, boxShadow: `0 0 40px 6px rgba(255,178,87,.5)` }} />
    </AbsoluteFill>
  )
}
