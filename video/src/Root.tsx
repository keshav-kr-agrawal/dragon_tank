import React from 'react'
import { Composition, Folder, Still } from 'remotion'
import { DragonTankVideo } from './DragonTankVideo'
import { Thumbnail } from './compositions/Thumbnail'
import { HEIGHT, WIDTH } from './theme'
import './theme/fonts'
import { FPS, FRAMES } from './theme/timeline'

// Rendered with --scale=2: every letter, page and 3D picture is then drawn at 3840 x 2160
export const Root: React.FC = () => (
  <Folder name="DragonTank">
    <Composition id="DragonTank" component={DragonTankVideo} durationInFrames={FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ subtitles: true, sound: true }} />
    <Still id="Thumbnail" component={Thumbnail} width={WIDTH} height={HEIGHT} />
  </Folder>
)
