import React from 'react'
import { useCurrentFrame } from 'remotion'
import DragonFace from '../../../frontend/components/pitch/DragonFace'
import { move } from '../animations'
import { color, font } from '../theme'

/** The product's own mark: its drawing and its name, exactly as in the app's header (frontend/components/SiteShell.tsx) */
export const LogoReveal: React.FC<{ at?: number; size?: number }> = ({ at = 0, size = 190 }) => {
  const frame = useCurrentFrame()
  const face = move(frame, at, at + 20, 0, 1)
  const name = move(frame, at + 5, at + 30, 0, 1)
  if (frame < at) return null
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.2 }}>
      <div style={{ opacity: Math.min(1, face * 2), transform: `scale(${1.35 - 0.35 * face})`, filter: face < 0.97 ? `blur(${(1 - face) * 14}px)` : undefined, lineHeight: 0 }}>
        <DragonFace id="roaster" size={size} />
      </div>
      <div style={{ fontFamily: font.display, fontWeight: 700, fontSize: size * 0.92, lineHeight: 1, letterSpacing: '-0.02em', color: color.paper, clipPath: `inset(-20% ${(1 - name) * 100}% -20% 0)`, transform: `translateX(${(1 - name) * -40}px) translateY(4%)`, whiteSpace: 'nowrap' }}>
        Dragon Tank
      </div>
    </div>
  )
}
