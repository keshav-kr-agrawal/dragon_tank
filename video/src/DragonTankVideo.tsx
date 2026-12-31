import React from 'react'
import { Audio } from '@remotion/media'
import { AbsoluteFill, Sequence, staticFile } from 'remotion'
import { Finish } from './components/Finish'
import { SubtitleTrack } from './components/SubtitleTrack'
import { ChangeScene } from './scenes/Transformation'
import { FinancialSimulation } from './scenes/FinancialSimulation'
import { Finale } from './scenes/Finale'
import { Hook } from './scenes/Hook'
import { Investors } from './scenes/Investors'
import { PitchDemo } from './scenes/PitchDemo'
import { Problem } from './scenes/Problem'
import { ProductReveal } from './scenes/ProductReveal'
import { color } from './theme'
import { SceneId, SCENES } from './theme/timeline'

const VIEWS: Record<SceneId, React.FC> = {
  hook: Hook, problem: Problem, reveal: ProductReveal, investors: Investors, demo: PitchDemo, numbers: FinancialSimulation, change: ChangeScene, finale: Finale
}

export type FilmProps = { subtitles: boolean; sound: boolean }

export const DragonTankVideo: React.FC<FilmProps> = ({ subtitles, sound }) => (
  <AbsoluteFill style={{ backgroundColor: color.obsidian }}>
    {SCENES.map(({ id, from, frames }) => {
      const View = VIEWS[id]
      return <Sequence key={id} name={id} from={from} durationInFrames={frames}><View /></Sequence>
    })}
    <Finish />
    {subtitles && <SubtitleTrack />}
    {/* Voice, score and effects, balanced by scripts/mix.py */}
    {sound && <Audio src={staticFile('audio/film.wav')} />}
  </AbsoluteFill>
)
