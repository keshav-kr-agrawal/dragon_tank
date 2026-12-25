import React, { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, PhoneOff, Volume2 } from 'lucide-react'
import { DragonAvatar } from '../pitch/DragonFace'
import { DRAGON_FOCUS } from '../pitch/dragons'
import type { Language, VoiceCall } from './useVoiceCall'

const STATE: Record<string, string> = {
  connecting: 'Connecting…',
  listening: 'Listening to you',
  thinking: 'Thinking…',
  speaking: 'Speaking',
  reconnecting: 'Reconnecting…'
}

/** The call, in one row above the conversation. It never covers what was said. */
export function VoiceBar({ call, view }: { call: VoiceCall; view?: string }) {
  const { phase, caption, muted } = call
  const state = muted && phase === 'listening' ? 'Your microphone is off' : STATE[phase]
  return (
    <section aria-label="Voice call with Mira" className="relative z-50 border-b border-line bg-white px-3 py-2 sm:px-5">
      <div className="flex items-center gap-3">
        <span data-stage-thing="Mira" className={phase === 'speaking' ? 'rounded-full ring-2 ring-marigold ring-offset-2' : ''}>
          <DragonAvatar id="mira" mood={phase === 'thinking' ? 'thinking' : 'neutral'} size={44} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">
            <span className="font-semibold">Mira</span>
            <span className="hidden text-muted sm:inline"> {view && DRAGON_FOCUS[view] ? `tests ${DRAGON_FOCUS[view].tests.toLowerCase()}` : 'AI investor'}</span>
            <span className="text-muted"> · </span>
            <span role="status" className="font-semibold">{state}</span>
          </p>
          <p className="line-clamp-2 min-h-[1.25rem] text-sm leading-5 text-muted" lang={caption && /[\u0900-\u097F]/.test(caption.text) ? 'hi' : undefined}>
            {caption ? <><span className="font-semibold">{caption.who === 'you' ? 'You: ' : 'Mira: '}</span>{caption.text}</> : phase === 'connecting' ? 'Allow the microphone if your browser asks.' : 'What is said appears here.'}
          </p>
        </div>
        <button onClick={call.toggleMute} disabled={phase === 'connecting'} aria-pressed={muted} className="btn-secondary !px-3 !py-2.5 !text-sm">
          {muted ? <MicOff size={17} /> : <Mic size={17} />}
          <span className="sr-only sm:not-sr-only">{muted ? 'Unmute' : 'Mute'}</span>
        </button>
        <button onClick={() => void call.end()} className="btn-primary !bg-red-700 !px-3 !py-2.5 !text-sm hover:!bg-red-800">
          <PhoneOff size={17} /> End
        </button>
      </div>
      {call.blocked && (
        <button onClick={call.hear} className="btn-primary mt-2 w-full !py-2.5 !text-sm"><Volume2 size={17} /> Turn on Mira’s sound</button>
      )}
      {call.hint && <p role="alert" className="mt-1.5 text-sm font-semibold text-[#8A1C14]">{call.hint}</p>}
    </section>
  )
}

/** Shown before every call: who is speaking, where the voice goes, and the way back to typing */
export function StartCall({ call, onStart, onClose }: { call: VoiceCall; onStart: (language: Language) => void; onClose: () => void }) {
  const [language, setLanguage] = useState<Language>('en')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
    call.prepare()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <section aria-labelledby="call-title" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <DragonAvatar id="mira" size={56} />
        <div>
          <h2 id="call-title" ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold outline-none">Talk to Mira</h2>
          <p className="text-[15px] text-muted">An AI character. A fictional investor, not a real person.</p>
        </div>
      </div>
      <p className="mt-4 text-base leading-relaxed">
        Speak as you would to an investor. Mira does the sums with a calculator, shows them on your screen, and you can interrupt at any time.
      </p>
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">Language of the call</legend>
        <div className="mt-1.5 flex gap-2">
          {(['en', 'hi'] as const).map((value) => (
            <label key={value} className={`cursor-pointer rounded-lg border px-4 py-2.5 text-[15px] font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1D5FD1] ${language === value ? 'border-ink bg-ink text-white' : 'border-[#C9CED6] bg-white'}`}>
              <input type="radio" name="call-language" className="sr-only" checked={language === value} onChange={() => setLanguage(value)} />
              {value === 'en' ? 'English' : <span lang="hi">हिंदी</span>}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Your voice goes to Voqalize, a voice service in India, which turns it into text and keeps the text of the call. We ask it
        not to record the sound. The text also goes to our server and our AI provider, as when you type. Do not say phone numbers, passwords
        or other private details. <a href="/privacy#voice" target="_blank" className="underline underline-offset-2">Privacy</a>
      </p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button onClick={() => onStart(language)} className="btn-primary"><Mic size={17} /> Start the call</button>
        <button onClick={onClose} className="btn-secondary">I’ll type instead</button>
      </div>
    </section>
  )
}

export function CallProblem({ call, onRetry, onClose }: { call: VoiceCall; onRetry: () => void; onClose: () => void }) {
  if (call.active || !call.problem) return null
  const failed = call.phase === 'error'
  return (
    <div role={failed ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-base ${failed ? 'bg-[#FBE0DE] text-[#5F120C]' : 'bg-surface'}`}>
      <p>{call.problem}</p>
      <p className="mt-1 flex gap-5 font-semibold">
        <button onClick={onRetry} className="py-1 underline underline-offset-4">{failed ? 'Try again' : 'Call again'}</button>
        <button onClick={onClose} className="py-1 underline underline-offset-4">Keep typing</button>
      </p>
    </div>
  )
}
