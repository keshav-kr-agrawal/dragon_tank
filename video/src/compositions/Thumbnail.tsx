import React from 'react'
import { AbsoluteFill } from 'remotion'
import DragonFace from '../../../frontend/components/pitch/DragonFace'
import { Finish } from '../components/Finish'
import { InvestorBoardroom } from '../components/InvestorBoardroom'
import { color, font } from '../theme'
import type { Shot } from '../three/boardroom'
import { closeUp, only } from '../three/shots'

const shot = (): Partial<Shot> => {
  const { camera, target } = closeUp('roaster', 'right', 2.3, -0.2)
  return { camera, target: [target[0], target[1] - 0.02, target[2]], fov: 30, lamp: 0.85, painting: 0.5, rim: 1.5, glow: 0.3, key: only('roaster', 0.62, 0.05), lean: only('roaster', 0.12), turn: only('roaster', -6) }
}

export const Thumbnail: React.FC = () => (
  <AbsoluteFill>
    <InvestorBoardroom shot={shot} />
    <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(10,9,11,.88) 0%, rgba(10,9,11,.6) 38%, transparent 60%)' }} />
    <div style={{ position: 'absolute', left: 90, top: 214, fontFamily: font.display, fontWeight: 800, fontSize: 204, lineHeight: 0.88, letterSpacing: '-0.035em', color: color.paper }}>
      Would You<br />Survive<br /><span style={{ color: color.marigold }}>the Pitch?</span>
    </div>
    <div style={{ position: 'absolute', left: 92, bottom: 84, display: 'flex', alignItems: 'center', gap: 20, fontFamily: font.display, fontWeight: 700, fontSize: 70, color: color.paper }}>
      <DragonFace id="roaster" size={84} /> Dragon Tank
    </div>
    <Finish />
  </AbsoluteFill>
)
