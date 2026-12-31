import React from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { move } from '../animations'
import { AnimatedLineChart } from '../components/BreakEvenChart'
import { CameraPan, clips, CursorAnimation, lookAt, ProductBrowserFrame, ProductScreenCapture } from '../components/ProductBrowserFrame'
import { AnimatedWordReveal, Label } from '../components/type'
import { color, ease } from '../theme'

const { numbers } = clips
const m = numbers.marks
/** Moments of the scene: the voice names the change, then the founder makes it */
export const COSTS = 118
export const PRICE = 356
export const KEEP = 446
const END = 540
// Every value here is the app's own answer to that change; scripts/check-numbers.py asks its calculator again
export const PLANS = [
  { at: 0, left: 18, breakEven: 1000, tint: color.paper },
  { at: COSTS + 6, left: 6, breakEven: 3000, tint: color.loss },
  { at: PRICE + 6, left: 16, breakEven: 1125, tint: color.marigold }
]

const inClip = (f: number) =>
  interpolate(f, [0, 62, 70, COSTS, COSTS + 6, COSTS + 40, 312, 320, PRICE, PRICE + 6, PRICE + 36, KEEP, KEEP + 6, KEEP + 36],
    [0, m.costsOpen, m.costsOpen + 5, m.costs, m.costsDone, m.costsDone + 30, m.priceOpen, m.priceOpen + 5, m.price, m.priceDone, m.priceDone + 30, m.keep, m.kept, m.kept + 30], { extrapolateRight: 'clamp' })

const mid = (b: { x: number; y: number; w: number; h: number }, p = 0.5) => ({ x: b.x + b.w * p, y: b.y + b.h / 2 })

export const FinancialSimulation: React.FC = () => {
  const f = useCurrentFrame()
  const enter = move(f, 0, 30, 0, 1)
  const b = numbers.boxes
  const book = b.notebook
  const y = (at: number) => (at - (book.y + book.h / 2))
  const view = CameraPan(f, [
    { from: 0, to: 0, view: lookAt(book, 1.42, 338, -10) },
    { from: 92, to: COSTS + 4, view: lookAt(book, 1.42, 338, y(b.costsField.y) * 0.18) },
    { from: COSTS + 40, to: END, view: lookAt(book, 1.42, 338, -10) }
  ])
  const alarm = move(f, COSTS + 6, COSTS + 30, 0, 1) * (1 - move(f, PRICE + 6, PRICE + 40, 0, 1))
  const heads: [number, number, string][] = [[14, COSTS, 'Your plan today'], [COSTS + 10, PRICE, 'Ingredients up 20%'], [PRICE + 10, KEEP + 24, 'Price from ₹120 to ₹130'], [KEEP + 34, END + 30, 'Calculated in code. Never guessed.']]
  return (
    <AbsoluteFill style={{ backgroundColor: color.obsidian }}>
      <AbsoluteFill style={{ background: 'radial-gradient(70% 80% at 72% 45%, #2b1e10 0%, #15100d 55%, #0a090b 100%)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(60% 70% at 74% 50%, rgba(170,45,30,.34) 0%, transparent 100%)', opacity: alarm }} />
      <ProductBrowserFrame view={view} tilt={{ x: 0, y: (1 - enter) * 14 }} style={{ transform: `translateX(${(1 - enter) * -300}px)`, opacity: Math.min(1, enter * 1.8) }}
        over={<CursorAnimation path={[
          { at: 30, x: book.x + 260, y: book.y + 620 },
          { at: 61, ...mid(b.Ingredients, 0.72), press: true },
          { at: COSTS - 1, ...mid(b.costsTry), press: true },
          { at: 200, x: book.x + 400, y: book.y + 560 },
          { at: 311, ...mid(b.priceRow, 0.72), press: true },
          { at: PRICE - 1, ...mid(b.priceTry), press: true },
          { at: KEEP - 1, ...mid(b.keep), press: true },
          { at: KEEP + 50, x: book.x + 380, y: book.y + 600 }
        ]} />}>
        <ProductScreenCapture clip="numbers" at={inClip(f)} />
      </ProductBrowserFrame>
      <div style={{ position: 'absolute', left: 940, top: 96, width: 900, opacity: move(f, 10, 28, 0, 1) }}>
        {heads.map(([from, to, text]) => f >= from && f < to + 10 && (
          <div key={text} style={{ position: 'absolute' }}><AnimatedWordReveal text={text} at={from} out={to} step={2} size={58} align="left" style={{ whiteSpace: 'nowrap' }} /></div>
        ))}
        <Label style={{ position: 'absolute', top: 76 }}>Profit in a month, after fixed costs</Label>
      </div>
      <div style={{ position: 'absolute', left: 950, top: 256 }}><AnimatedLineChart plans={PLANS} fixed={18000} orders={1400} start={16} /></div>
      <Label opacity={move(f, 40, 60, 0, 1)} style={{ position: 'absolute', left: 950, top: 880, fontSize: 23 }}>Chart drawn for this film from the app’s results.</Label>
      <AbsoluteFill style={{ backgroundColor: color.obsidian, opacity: move(f, END - 9, END, 0, 1, ease.in) }} />
    </AbsoluteFill>
  )
}
