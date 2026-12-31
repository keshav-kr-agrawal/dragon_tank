import React from 'react'
import { AbsoluteFill, staticFile, useCurrentFrame } from 'remotion'

/** Film grain and a slight fall-off to the corners. The grain also keeps dark gradients from turning into stripes. */
export const Finish: React.FC = () => {
  const frame = useCurrentFrame()
  const x = (frame * 197) % 512
  const y = (frame * 331) % 512
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(75% 80% at 50% 48%, transparent 55%, rgba(0,0,0,.34) 100%)' }} />
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile('grain.png')})`, backgroundSize: '512px', backgroundPosition: `${x}px ${y}px`, opacity: 0.055 }} />
    </AbsoluteFill>
  )
}
