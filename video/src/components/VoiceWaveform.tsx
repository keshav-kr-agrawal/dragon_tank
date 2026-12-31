import React from 'react'
import { useAudioData, visualizeAudio } from '@remotion/media-utils'
import { staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { color } from '../theme'

/** The real loudness of a recorded line, never a made-up wiggle */
export const VoiceWaveform: React.FC<{ file: string; from: number; bars?: number; height?: number; tint?: string }> = ({ file, from, bars = 24, height = 46, tint = color.marigold }) => {
  const frame = useCurrentFrame() - from
  const { fps } = useVideoConfig()
  const audioData = useAudioData(staticFile(file))
  if (!audioData || frame < 0) return null
  const levels = visualizeAudio({ fps, frame, audioData, numberOfSamples: 64, smoothing: true })
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, height }}>
      {Array.from({ length: bars }, (_, i) => {
        const level = Math.min(1, (levels[1 + Math.abs(i - bars / 2 + 0.5)|0] ?? 0) * 5.5) ** 0.7
        return <span key={i} style={{ width: 5, height: Math.max(5, level * height), borderRadius: 5, backgroundColor: tint }} />
      })}
    </div>
  )
}
