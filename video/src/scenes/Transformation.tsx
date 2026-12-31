import React from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { move } from '../animations'
import { CameraPan, clips, lookAt, ProductBrowserFrame, ProductScreenCapture } from '../components/ProductBrowserFrame'
import { InvestorBoardroom } from '../components/InvestorBoardroom'
import { ScenarioComparison } from '../components/ScenarioComparison'
import { color, ease } from '../theme'
import type { Shot } from '../three/boardroom'
import { closeUp, only } from '../three/shots'

const { verdict, todo } = clips
const SPLIT = 166
/** The Dragon who said "You have real data, but…". Not won over in this session, and not shown as won over. Listening. */
const listening = (f: number): Partial<Shot> => {
  const { camera, target } = closeUp('d2c', 'right', 3.0 - 0.0016 * (f - SPLIT), -0.06, 0.92)
  return { camera, target, fov: 29, lamp: 0.9, painting: 0.6, rim: 1.2, glow: 0.25, key: only('d2c', 0.5, 0.03), turn: only('d2c', -7), lean: only('d2c', 0.04 + 0.12 * move(f, 262, 330, 0, 1, ease.inOut)) }
}

/** Six votes, the score with its reasons, then the list of tests */
export const ChangeScene: React.FC = () => {
  const f = useCurrentFrame()
  const enter = move(f, 0, 24, 0, 1)
  const at = interpolate(f, [0, 5, 60, 86], [verdict.marks.votes, verdict.marks.votes + 1, verdict.marks.votes + 32, verdict.marks.votes + 50], { extrapolateRight: 'clamp' })
  const book = todo.boxes.notebook
  const view = CameraPan(f, [
    { from: 0, to: 58, view: { x: 485, y: 400, zoom: 1.46 } },
    { from: 84, to: 98, view: { x: 485, y: 440, zoom: 1.6 } },
    { from: 122, to: SPLIT, view: lookAt(book, 1.62, 0, -130) }
  ])
  const leave = move(f, SPLIT - 6, SPLIT + 10, 0, 1, ease.in)
  return (
    <AbsoluteFill style={{ backgroundColor: color.obsidian }}>
      <AbsoluteFill style={{ background: 'radial-gradient(75% 80% at 50% 30%, #33210f 0%, #16100d 55%, #0a090b 100%)' }} />
      {f < SPLIT + 12 && (
        <ProductBrowserFrame view={{ ...view, zoom: view.zoom * (0.94 + 0.06 * enter) }} tilt={{ x: (1 - enter) * 10, y: 0 }} style={{ opacity: Math.min(1, enter * 1.8) * (1 - leave), transform: `translateX(${-leave * 260}px)` }}>
          <ProductScreenCapture clip={f < 104 ? 'verdict' : 'todo'} at={f < 104 ? at : 1} />
        </ProductBrowserFrame>
      )}
      {/* The founder's first words, and the numbers of the plan they kept in this session */}
      <ScenarioComparison
        at={SPLIT} before="“All our friends say it is a great idea.”" times={[262, 280, 298]} behind={<InvestorBoardroom shot={listening} />}
        after={[{ value: '₹16', means: 'left from every order' }, { value: '1,125', means: 'orders a month to break even' }, { value: '92 of 210', means: 'students ordered again' }]}
      />
      <AbsoluteFill style={{ backgroundColor: color.obsidian, opacity: move(f, 351, 360, 0, 1, ease.in) }} />
    </AbsoluteFill>
  )
}
