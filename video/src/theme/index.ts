import { Easing } from 'remotion'

/** The look of the film. Marigold, ink and both typefaces are the app's own (frontend/tailwind.config.js, app/layout.tsx). */
export const color = {
  obsidian: '#0A090B',
  charcoal: '#17191E',
  raised: '#201E22',
  hairline: 'rgba(244, 238, 227, 0.14)',
  paper: '#F4EEE3',
  dim: 'rgba(244, 238, 227, 0.62)',
  marigold: '#F5B41C',
  lamp: '#FFB257',
  gain: '#5CC892',
  loss: '#EF6A57',
  ink: '#17191E'
} as const

export const font = {
  display: '"Anek Latin", system-ui, sans-serif',
  body: '"Plus Jakarta Sans", system-ui, sans-serif'
} as const

/** Rendered with --scale=2, so every glyph, picture and 3D pixel is drawn at 3840 x 2160 */
export const WIDTH = 1920
export const HEIGHT = 1080
/** Nothing important outside the margin, and nothing but subtitles below the line */
export const safe = { margin: 110, subtitleLine: 962 } as const

export const ease = {
  /** Arrives quickly, settles slowly. For things that enter. */
  out: Easing.bezier(0.16, 1, 0.3, 1),
  /** For a camera: no visible start or stop */
  camera: Easing.bezier(0.45, 0.02, 0.18, 1),
  /** Leaves slowly, then gone */
  in: Easing.bezier(0.6, 0, 0.9, 0.3),
  inOut: Easing.bezier(0.65, 0, 0.35, 1)
} as const
