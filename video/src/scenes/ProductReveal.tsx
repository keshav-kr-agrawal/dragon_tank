import React from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { drift, move } from '../animations'
import { LogoReveal } from '../components/LogoReveal'
import { ProductBrowserFrame, ProductScreenCapture, VIEW } from '../components/ProductBrowserFrame'
import { AnimatedWordReveal } from '../components/type'
import { color, ease } from '../theme'

const OPEN = 74 // the logo steps aside and the product comes in
export const ProductReveal: React.FC = () => {
  const f = useCurrentFrame()
  const aside = move(f, OPEN, OPEN + 34, 0, 1, ease.camera)
  const line = move(f, 0, 22, 1, 0)
  const enter = move(f, OPEN + 4, OPEN + 58, 0, 1)
  const leave = move(f, 304, 324, 0, 1, ease.in)
  return (
    <AbsoluteFill style={{ backgroundColor: color.obsidian }}>
      <AbsoluteFill style={{ background: `radial-gradient(${60 + aside * 10}% 62% at ${50 + aside * 20}% 50%, #4a2c10 0%, #1a110c 55%, #0a090b 100%)`, opacity: move(f, 0, 26, 0.2, 1) }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 538, height: 4 + (1 - line) * 420, transform: `translateY(${-(1 - line) * 210}px)`, background: `linear-gradient(90deg, transparent, ${color.lamp} 25%, #fff3dc 50%, ${color.lamp} 75%, transparent)`, opacity: line * 0.9, filter: `blur(${(1 - line) * 46}px)` }} />
      <div style={{ position: 'absolute', left: 960 + (110 - 960) * aside, top: 540 + (232 - 540) * aside, transform: `translate(${-50 * (1 - aside)}%, -50%) scale(${1.04 + f * 0.0004 - aside * 0.66})`, transformOrigin: '0 50%', opacity: 1 - leave }}>
        <LogoReveal at={1} size={236} />
      </div>
      <div style={{ position: 'absolute', left: 110, top: 366, opacity: 1 - leave }}>
        {/* Each part arrives as the voice says it */}
        <AnimatedWordReveal text={'Pitch.\nGet challenged.\nBuild stronger.'} at={94} step={[0, 102, 106, 143, 148]} size={112} align="left" accent={['stronger']} />
      </div>
      <ProductBrowserFrame
        floor={false}
        view={{ x: VIEW.width / 2, y: VIEW.height / 2, zoom: 0.93 + (f - OPEN) * 0.00028 + leave * 0.5 }}
        tilt={{ x: 3 + drift(f, 2) * 0.6, y: -19 + 6 * move(f, OPEN, 324, 0, 1, ease.inOut) }}
        style={{ transform: `translate(${705 + (1 - enter) * 900 - leave * 330}px, ${30 + drift(f, 4) * 5}px)`, opacity: Math.min(1, enter * 2) * (1 - leave * 0.9) }}
      >
        <ProductScreenCapture clip="home" at={Math.max(0, f - OPEN - 40)} />
      </ProductBrowserFrame>
    </AbsoluteFill>
  )
}
