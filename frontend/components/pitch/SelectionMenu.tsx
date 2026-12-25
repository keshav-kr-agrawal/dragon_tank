import React, { useEffect, useState } from 'react'
import type { ExplainMode } from './types'

const ACTIONS: { mode: ExplainMode; label: string }[] = [
  { mode: 'meaning', label: 'Meaning' },
  { mode: 'formula', label: 'Formula' },
  { mode: 'apply', label: 'In my project' }
]

interface Picked {
  text: string
  context: string
  left: number
  top: number
}

/** Appears next to any words the student selects inside an element marked data-explainable. */
export default function SelectionMenu({
  onPick
}: {
  onPick: (text: string, context: string, mode: ExplainMode) => void
}) {
  const [picked, setPicked] = useState<Picked | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>

    const read = () => {
      const selection = window.getSelection()
      const text = selection?.toString().replace(/\s+/g, ' ').trim() ?? ''
      if (!selection || selection.isCollapsed || text.length < 2 || text.length > 400) return setPicked(null)

      const range = selection.getRangeAt(0)
      const elementOf = (node: Node) => (node instanceof Element ? node : node.parentElement)
      const block = elementOf(range.startContainer)?.closest('[data-explainable]')
      if (!block || !elementOf(range.endContainer)?.closest('[data-explainable]')) return setPicked(null)

      const box = range.getBoundingClientRect()
      const touch = window.matchMedia('(pointer: coarse)').matches
      const width = 300
      const left = Math.min(Math.max(box.left + box.width / 2 - width / 2, 8), window.innerWidth - width - 8)
      // Phones show their own copy menu above the words, so ours goes below
      const above = box.top - 52
      const top = touch || above < 8 ? Math.min(box.bottom + (touch ? 28 : 8), window.innerHeight - 56) : above
      setPicked({ text, context: (block.textContent ?? '').slice(0, 3000), left: Math.max(left, 8), top })
    }

    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(read, 180)
    }
    const hide = () => setPicked(null)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide()

    document.addEventListener('selectionchange', later)
    document.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', later)
      document.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  if (!picked) return null
  return (
    <div
      role="toolbar"
      aria-label="Explain the selected words"
      className="fixed z-[60] flex w-[300px] rounded-xl bg-white p-1 text-stone-900 shadow-2xl ring-1 ring-black/10"
      style={{ left: picked.left, top: picked.top }}
      onPointerDown={(e) => e.preventDefault()}
    >
      {ACTIONS.map((action) => (
        <button
          key={action.mode}
          className="flex-1 whitespace-nowrap rounded-lg px-2 py-2 text-[13px] font-semibold hover:bg-amber-100"
          onClick={() => {
            onPick(picked.text, picked.context, action.mode)
            window.getSelection()?.removeAllRanges()
            setPicked(null)
          }}
        >
          {action.label}
        </button>
      ))}
    </div>
  )
}
