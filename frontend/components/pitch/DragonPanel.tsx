import React from 'react'
import { ALL_DRAGON_PROFILES } from '../dragonDialogues'
import DragonFace, { Mood, VOTE_MOOD } from './DragonFace'
import { DRAGON_FOCUS, firstName } from './dragons'
import type { Vote } from './types'
import { DecisionTag } from './Verdict'

/** The six Dragons behind their table. They react, and tapping one sends the next answer to them. */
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
    <div role="group" aria-label="Choose who should answer next" className="grid shrink-0 grid-cols-6 border-b-4 border-table px-1 pt-3 sm:px-5">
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
            className={`group flex min-w-0 flex-col items-center rounded-t-2xl px-0.5 pb-2 pt-1 text-center transition-colors ${
              chosen ? 'bg-white/15' : 'hover:bg-white/[0.07]'
            }`}
          >
            <DragonFace
              id={id}
              mood={mood}
              size="100%"
              className={`block aspect-square h-auto w-full max-w-[3.4rem] shrink-0 transition-transform duration-300 group-hover:-translate-y-1 sm:max-w-[4.5rem] ${
                speaking || chosen ? '-translate-y-1 scale-110' : ''
              }`}
            />
            <span className="mt-1.5 max-w-full shrink-0 truncate text-xs leading-5 font-semibold text-white sm:text-sm">{firstName(id)}</span>
            {vote ? (
              <span className="mt-1"><DecisionTag decision={vote.decision} short /></span>
            ) : (
              <span className="hidden text-xs text-lilac sm:block">{DRAGON_FOCUS[id].tests}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
