import React from 'react'

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Text whose difficult words are underlined. Clicking one explains it in the notebook. */
export default function ExplainableText({
  text,
  terms = [],
  onTerm
}: {
  text: string
  terms?: string[]
  onTerm: (term: string) => void
}) {
  if (!terms.length) return <>{text}</>
  const longestFirst = [...terms].sort((a, b) => b.length - a.length).map(escape)
  const parts = text.split(new RegExp(`(?<![\\p{L}\\p{N}])(${longestFirst.join('|')})(?![\\p{L}\\p{N}])`, 'giu'))
  const seen = new Set<string>()

  return (
    <>
      {parts.map((part, i) => {
        const isTerm = i % 2 === 1 && !seen.has(part.toLowerCase())
        if (!isTerm) return part
        seen.add(part.toLowerCase())
        // A span, not a button, so the student can still drag a selection across it
        return (
          <span
            key={i}
            role="button"
            tabIndex={0}
            className="term"
            aria-label={`${part}. Show meaning`}
            onClick={() => {
              if (window.getSelection()?.isCollapsed) onTerm(part)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onTerm(part)
              }
            }}
          >
            {part}
          </span>
        )
      })}
    </>
  )
}
