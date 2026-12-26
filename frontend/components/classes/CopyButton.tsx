'use client'

import React, { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export default function CopyButton({ text, label, primary }: { text: string; label: string; primary?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'refused'>('idle')
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={`${primary ? 'btn-primary' : 'btn-secondary'} !px-4 !py-2.5 !text-sm`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            setState('copied')
            setTimeout(() => setState('idle'), 2000)
          } catch {
            setState('refused')
          }
        }}
      >
        {state === 'copied' ? <Check size={15} /> : <Copy size={15} />} {state === 'copied' ? 'Copied' : label}
      </button>
      {state === 'refused' && <span className="break-all text-sm">{text}</span>}
    </span>
  )
}
