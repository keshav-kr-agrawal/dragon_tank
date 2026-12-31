import data from '../data/timeline.json'

export const FPS = data.fps
export const BEAT = (60 / data.bpm) * FPS // 18 frames
export const BAR = BEAT * 4
export type SceneId = 'hook' | 'problem' | 'reveal' | 'investors' | 'demo' | 'numbers' | 'change' | 'finale'

let at = 0
/** Where each scene starts and how long it is, in frames. The music, the voice and the subtitles use the same file. */
export const SCENES = data.scenes.map((s) => {
  const scene = { id: s.id as SceneId, from: at, frames: Math.round(s.bars * BAR) }
  at += scene.frames
  return scene
})
export const FRAMES = at
