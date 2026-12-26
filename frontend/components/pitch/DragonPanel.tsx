import React from 'react'
import { ALL_DRAGON_PROFILES } from '../dragonDialogues'
import { DragonAvatar, Mood, VOTE_MOOD } from './DragonFace'
import { DRAGON_FOCUS, firstName } from './dragons'
import type { Vote } from './types'
import { DecisionTag } from './Verdict'

/** The six Dragons. Tapping one sends the next answer to them. */
export default function DragonPanel({
  target, onTarget, thinking, speaker, speakerMood, votes
}: {
  target: string | null
  onTarget: (id: string | null) => void
  thinking: boolean
  speaker?: string
  speakerMood: Mood
  votes: Vote[]
}) {
  return (
    <div role="group" aria-label="Choose who should answer next" className="grid shrink-0 grid-cols-6 border-b border-line px-1 py-2 sm:px-5">
      {ALL_DRAGON_PROFILES.map(({ id, name }) => {
        const vote = votes.find((v) => v.dragon_id === id)
        const chosen = target === id
        const speaking = !thinking && !votes.length && speaker === id
        const mood: Mood = vote ? VOTE_MOOD[vote.decision] : thinking ? 'thinking' : speaking ? speakerMood : 'neutral'
        return (
          <button
            key={id}
            aria-pressed={chosen}
            aria-label={`${name}, tests ${DRAGON_FOCUS[id].tests.toLowerCase()}`}
            title={chosen ? 'Let any Dragon answer' : `Ask ${name}`}
            onClick={() => onTarget(chosen ? null : id)}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 text-center transition-colors sm:flex-row sm:gap-2.5 sm:px-2 sm:text-left ${
              chosen ? 'bg-surface' : 'hover:bg-surface'
            }`}
          >
            <DragonAvatar id={id} mood={mood} size={44} ring={chosen || speaking} />
            <span className="min-w-0 max-w-full">
              <span className="block truncate text-xs font-semibold leading-5 sm:text-sm">{firstName(id)}</span>
              {vote ? (
                <DecisionTag decision={vote.decision} short />
              ) : (
                <span className="hidden truncate text-xs text-muted sm:block">{DRAGON_FOCUS[id].tests}</span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
