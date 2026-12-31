import React from 'react'
import { useCurrentFrame } from 'remotion'
import manifest from '../data/narration-manifest.json'
import { color, font } from '../theme'

/** A line that stands large in the picture (`on_screen`) is not repeated here, only in the SRT file. Two lines at most, always in the same place, in the strip that every scene leaves free */
export const SubtitleTrack: React.FC<{ offset?: number }> = ({ offset = 0 }) => {
  const frame = useCurrentFrame() + offset
  const line = manifest.lines.filter((l) => !l.on_screen).flatMap((l) => l.subtitles).find((s) => frame >= s.from && frame < s.to)
  if (!line) return null
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 40, display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: font.body, fontWeight: 600, fontSize: 34, lineHeight: 1.32, color: color.paper, textAlign: 'center', whiteSpace: 'pre-line',
          padding: '7px 22px 9px', borderRadius: 10, backgroundColor: 'rgba(8,7,9,.78)'
        }}
      >
        {line.text}
      </div>
    </div>
  )
}
