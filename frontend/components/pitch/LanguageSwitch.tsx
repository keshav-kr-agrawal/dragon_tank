import React from 'react'

/** English or Hinglish, for the Dragons' replies and the explanations */
export default function LanguageSwitch({ hinglish, onHinglish }: { hinglish: boolean; onHinglish: (on: boolean) => void }) {
  return (
    <div role="group" aria-label="Language of replies and explanations" className="flex w-fit shrink-0 rounded-lg bg-surface p-0.5 text-[13px] text-muted">
      {[false, true].map((value) => (
        <button
          key={String(value)}
          type="button"
          aria-pressed={hinglish === value}
          onClick={() => onHinglish(value)}
          className={`rounded-md px-2.5 py-1.5 font-semibold ${
            hinglish === value ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
          }`}
        >
          {value ? 'Hinglish' : 'English'}
        </button>
      ))}
    </div>
  )
}
