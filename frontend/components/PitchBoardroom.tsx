'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, NotebookPen, X } from 'lucide-react'
import { ALL_DRAGON_PROFILES } from './dragonDialogues'
import { IconMic, IconRotate, IconSeal, IconSend } from './IshaanIcons'
import { askExplain, sendPitch } from './pitch/api'
import { DRAGON_FOCUS, DragonMark, dragonById, firstName } from './pitch/dragons'
import ExplainableText from './pitch/ExplainableText'
import Notebook, { NotebookTab } from './pitch/Notebook'
import SelectionMenu from './pitch/SelectionMenu'
import { EMPTY_SESSION, ExplainMode, Message, Note, Session } from './pitch/types'
import { useSpeech } from './pitch/useSpeech'
import Verdict, { DecisionTag } from './pitch/Verdict'

const STORAGE_KEY = 'dragon-tank-session-v1'
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

const PITCH_TEMPLATE = `Who has the problem: 
What the problem is: 
What we built: 
Price and what one sale costs us: 
Proof so far (users, payments, tests): `

const SAMPLE_PITCHES = [
  {
    title: 'Late-night hostel snacks',
    note: 'Has real sales',
    text: 'We deliver snacks and coffee to 6 university hostels at night, within 15 minutes. Last month we sold ₹1.8 lakh worth. An average order is ₹120 and costs us ₹78 including delivery. 210 students ordered and 90 ordered more than once. We want ₹15 lakh for 7% to buy two electric scooters.'
  },
  {
    title: 'AI notes for exams',
    note: 'Many users, no income',
    text: 'We are 3 computer science students. Our app turns lecture PDFs into short notes and mock tests. 850 students on our campus have signed up. It is free for now. We plan to add a subscription later.'
  },
  {
    title: 'Hackathon social network',
    note: 'Only an idea',
    text: 'We won our college hackathon with an AI social network for students. 20 roommates signed up. Everyone in India will use this. We want ₹2 crore for 2%.'
  }
]

function loadSession(): Session {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!saved || !Array.isArray(saved.messages)) return EMPTY_SESSION
    // A page closed in the middle of a request leaves notes that will never finish
    const settle = (note: Note): Note => ({
      ...note,
      ...(note.status === 'loading' ? { status: 'error' as const, error: 'This was interrupted.' } : {}),
      followUps: (note.followUps ?? []).map(settle)
    })
    return { ...EMPTY_SESSION, ...saved, notes: (saved.notes ?? []).map(settle) }
  } catch {
    return EMPTY_SESSION
  }
}

interface PitchBoardroomProps {
  onBackToHome: () => void
  /** Text to place in the pitch box, for example the numbers from the calculator */
  draft?: string
}

export default function PitchBoardroom({ onBackToHome, draft }: PitchBoardroomProps) {
  const [session, setSession] = useState<Session>(EMPTY_SESSION)
  const [loaded, setLoaded] = useState(false)
  const [text, setText] = useState(draft ?? '')
  const [target, setTarget] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<'answer' | 'verdict' | null>(null)
  const [error, setError] = useState<{ message: string; final: boolean } | null>(null)
  const [typingId, setTypingId] = useState<string | null>(null)

  const [tab, setTab] = useState<NotebookTab>('notes')
  const [notebookOpen, setNotebookOpen] = useState(false) // only matters on small screens
  const [openNoteId, setOpenNoteId] = useState<string | null>(null)
  const [hinglish, setHinglish] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const floorRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const generation = useRef(0) // answers that arrive after a reset are ignored
  const speech = useSpeech(setText)

  const { messages, assessment, plan, notes } = session
  const lastVotes = [...messages].reverse().find((m) => m.votes?.length)?.votes
  const hasPitched = messages.some((m) => m.role === 'founder')

  useEffect(() => {
    const saved = loadSession()
    setSession(saved)
    setOpenNoteId(saved.notes[0]?.id ?? null)
    setLoaded(true)
    return () => {
      generation.current++
    }
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    } catch {
      // Private browsing or full storage: the session simply is not remembered
    }
  }, [session, loaded])

  // Show the newest message. If it is taller than the floor, start at its first line.
  const scrollToEnd = useCallback(() => {
    const floor = floorRef.current
    if (!floor) return
    const newest = floor.querySelector('article:last-of-type')
    const end = floor.scrollHeight - floor.clientHeight
    const start = newest
      ? newest.getBoundingClientRect().top - floor.getBoundingClientRect().top + floor.scrollTop - 16
      : end
    const newestIsLast = newest && !newest.nextElementSibling
    floor.scrollTo({ top: newestIsLast ? Math.min(start, end) : end })
  }, [])
  useEffect(scrollToEnd, [messages.length, waiting, error, scrollToEnd])

  // The box grows with the text
  useEffect(() => {
    const box = inputRef.current
    if (!box) return
    box.style.height = 'auto'
    box.style.height = `${Math.min(box.scrollHeight, 200)}px`
  }, [text])

  useEffect(() => {
    if (!notebookOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNotebookOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [notebookOpen])

  // ---------------------------------------------------------------------------
  // Pitching
  // ---------------------------------------------------------------------------
  const pitch = async (final: boolean) => {
    const said = final ? '' : text.trim()
    if (waiting || (!final && !said)) return
    speech.stop()
    setError(null)
    setWaiting(final ? 'verdict' : 'answer')
    const run = generation.current
    const before = session
    const founderMessage: Message = { id: newId(), role: 'founder', content: said }
    if (said) {
      setText('')
      setSession((s) => ({ ...s, messages: [...s.messages, founderMessage] }))
    }

    try {
      const turn = await sendPitch(before, said, final ? null : target, final)
      if (run !== generation.current) return
      const reply: Message = {
        id: newId(),
        role: 'dragon',
        dragonId: turn.speaker_id,
        content: turn.reply,
        question: turn.question,
        terms: turn.key_terms,
        ...(final ? { votes: turn.votes, score: turn.assessment.score, verdict: turn.assessment.verdict } : {})
      }
      setTypingId(reply.id)
      setSession((s) => ({
        ...s,
        sessionId: turn.session_id,
        messages: [...s.messages, reply],
        project: turn.project,
        assessment: turn.assessment,
        plan: turn.plan
      }))
      if (!session.notes.length) setTab(final ? 'score' : 'plan')
    } catch (e) {
      if (run !== generation.current) return
      // Nothing is lost: the words go back into the box
      if (said) {
        setSession((s) => ({ ...s, messages: s.messages.filter((m) => m.id !== founderMessage.id) }))
        setText((current) => current || said)
      }
      setError({ message: (e as Error).message, final })
    } finally {
      if (run === generation.current) setWaiting(null)
    }
  }

  const reset = () => {
    generation.current++
    speech.stop()
    setSession(EMPTY_SESSION)
    setText('')
    setTarget(null)
    setWaiting(null)
    setError(null)
    setOpenNoteId(null)
    setTab('notes')
    setConfirmReset(false)
  }

  // ---------------------------------------------------------------------------
  // Notebook
  // ---------------------------------------------------------------------------
  const updateNote = (id: string, change: Partial<Note>) => {
    const apply = (n: Note): Note =>
      n.id === id ? { ...n, ...change } : { ...n, followUps: n.followUps.map(apply) }
    setSession((s) => ({ ...s, notes: s.notes.map(apply) }))
  }

  const fetchNote = async (note: Note, parent?: Note) => {
    const run = generation.current
    updateNote(note.id, { status: 'loading', error: undefined })
    try {
      const earlier = parent
        ? [parent, ...parent.followUps].map((n) => (n.answer ? `${n.text}: ${n.answer.meaning}` : '')).join('\n')
        : ''
      const answer = await askExplain({
        text: (parent?.text ?? note.text).slice(0, 600),
        context: [parent?.context ?? note.context, earlier].filter(Boolean).join('\n\nAlready explained:\n'),
        mode: note.mode,
        question: note.mode === 'question' ? note.text : undefined,
        hinglish: note.hinglish,
        project: session.project,
        messages: session.messages
      })
      if (run === generation.current) updateNote(note.id, { status: 'done', answer })
    } catch (e) {
      if (run === generation.current) updateNote(note.id, { status: 'error', error: (e as Error).message })
    }
  }

  const explain = (picked: string, context: string, mode: ExplainMode) => {
    setTab('notes')
    setNotebookOpen(true)
    const same = notes.find(
      (n) =>
        n.text.toLowerCase() === picked.toLowerCase() &&
        n.mode === mode && n.hinglish === hinglish && n.status !== 'error' &&
        // Before the project was known, or from the word list, the answer was general: ask again
        n.answer?.source !== 'glossary'
    )
    if (same) {
      setSession((s) => ({ ...s, notes: [same, ...s.notes.filter((n) => n.id !== same.id)] }))
      return setOpenNoteId(same.id)
    }
    const note: Note = { id: newId(), text: picked, context, mode, hinglish, status: 'loading', followUps: [] }
    setSession((s) => ({ ...s, notes: [note, ...s.notes] }))
    setOpenNoteId(note.id)
    void fetchNote(note)
  }

  const followUp = (parent: Note, question: string) => {
    const note: Note = {
      id: newId(), text: question, context: '', mode: 'question', hinglish, status: 'loading', followUps: []
    }
    updateNote(parent.id, { followUps: [...parent.followUps, note] })
    void fetchNote(note, parent)
  }

  return (
    <div className="pitch-room flex h-[100dvh] flex-col overflow-hidden text-[#EFE3D3]">
      <header className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5 sm:px-5">
        <button onClick={onBackToHome} aria-label="Back to home" className="room-btn p-2.5">
          <ArrowLeft size={17} />
        </button>
        <h1 className="mr-auto pl-1 whitespace-nowrap font-display text-lg font-medium text-[#FFF7EA] sm:text-2xl">Dragon Tank</h1>

        {confirmReset ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden sm:inline">Clear this pitch and your notes?</span>
            <button onClick={reset} className="rounded-xl bg-red-300 px-3 py-2 font-bold text-red-950 hover:bg-red-200">
              Clear all
            </button>
            <button onClick={() => setConfirmReset(false)} className="room-btn px-3 py-2">Keep</button>
          </div>
        ) : (
          <>
            {(hasPitched || notes.length > 0) && (
              <button onClick={() => setConfirmReset(true)} aria-label="Start a new pitch" className="room-btn flex items-center gap-2 p-2.5 text-sm font-semibold sm:px-3.5">
                <IconRotate size={16} />
                <span className="hidden sm:inline">New pitch</span>
              </button>
            )}
            <button
              onClick={() => pitch(true)}
              disabled={!hasPitched || !!waiting}
              title={hasPitched ? 'All six Dragons decide: in or out' : 'Pitch first'}
              className="flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#F1C27A] px-3.5 py-2 text-sm font-bold text-stone-950 transition-colors hover:bg-[#F8D59C] disabled:bg-white/10 disabled:text-[#B5A594]"
            >
              <IconSeal size={16} />
              Final verdict
            </button>
            <button
              onClick={() => setNotebookOpen(true)}
              aria-label="Open notebook"
              className="room-btn p-2.5 lg:hidden"
            >
              <NotebookPen size={17} />
            </button>
          </>
        )}
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_470px]">
        <main className="flex min-h-0 min-w-0 flex-col">
          {/* The panel. Choosing a Dragon sends the next answer to them. */}
          <div role="group" aria-label="Choose who should answer" className="flex shrink-0 gap-1 overflow-x-auto px-3 py-3 sm:grid sm:grid-cols-6 sm:px-5">
            {ALL_DRAGON_PROFILES.map((d) => {
              const vote = lastVotes?.find((v) => v.dragon_id === d.id)
              const chosen = target === d.id
              return (
                <button
                  key={d.id}
                  aria-pressed={chosen}
                  onClick={() => {
                    setTarget(chosen ? null : d.id)
                    inputRef.current?.focus()
                  }}
                  title={chosen ? 'Let any Dragon answer' : `Ask ${d.name}`}
                  className={`flex min-w-[92px] flex-col items-center gap-1.5 rounded-2xl px-1.5 py-2 text-center transition-colors ${
                    chosen ? 'bg-white/15 ring-1 ring-[#F1C27A]' : 'hover:bg-white/[0.07]'
                  }`}
                >
                  <DragonMark id={d.id} size={36} />
                  <span className="text-sm font-semibold leading-none text-[#FFF7EA]">{firstName(d.id)}</span>
                  {vote ? (
                    <DecisionTag decision={vote.decision} short />
                  ) : (
                    <span className="text-xs leading-tight text-[#CDBBA6]">{DRAGON_FOCUS[d.id]}</span>
                  )}
                </button>
              )
            })}
          </div>

          {/* The floor */}
          <div ref={floorRef} className="min-h-0 flex-1 overflow-y-auto border-t border-white/10 px-4 py-5 sm:px-8">
            <div className="mx-auto max-w-2xl space-y-7">
              {loaded && !hasPitched && (
                <Opening
                  onTemplate={() => {
                    setText(PITCH_TEMPLATE)
                    inputRef.current?.focus()
                  }}
                  onSample={(sample) => {
                    setText(sample)
                    inputRef.current?.focus()
                  }}
                />
              )}

              {messages.map((m) =>
                m.role === 'founder' ? (
                  <div key={m.id} className="ml-auto w-fit max-w-[88%] whitespace-pre-line rounded-2xl rounded-br-md bg-[#F3E7D3] px-4 py-3 text-[15px] leading-relaxed text-stone-900 [overflow-wrap:anywhere]">
                    {m.content}
                  </div>
                ) : (
                  <DragonReply
                    key={m.id}
                    message={m}
                    session={session}
                    typing={m.id === typingId}
                    onTyped={scrollToEnd}
                    onTerm={(term) => explain(term, [m.content, m.question].filter(Boolean).join(' '), 'meaning')}
                  />
                )
              )}

              {waiting && (
                <p role="status" className="flex items-center gap-3 text-[15px] text-[#CDBBA6]">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#F1C27A]" />
                  {waiting === 'verdict'
                    ? 'The Dragons are deciding…'
                    : target
                      ? `${firstName(target)} is thinking about your answer…`
                      : 'The Dragons are thinking about your answer…'}
                </p>
              )}

              {error && (
                <div role="alert" className="rounded-2xl border border-red-300/40 bg-red-950/40 px-4 py-3 text-[15px]">
                  <p>{error.message}</p>
                  <button onClick={() => pitch(error.final)} className="mt-1.5 py-1 font-semibold text-[#F1C27A] underline underline-offset-4">
                    Try again
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* The founder's side of the table */}
          <div className="shrink-0 border-t border-white/10 bg-black/20 px-3 pb-3 pt-2.5 sm:px-8">
            <div className="mx-auto max-w-2xl">
              {(target || plan?.question || speech.error) && (
                <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  {target && (
                    <button onClick={() => setTarget(null)} className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20">
                      To {firstName(target)} <X size={14} aria-label="Remove" />
                    </button>
                  )}
                  {plan?.question && (
                    <button
                      onClick={() => {
                        setTab('plan')
                        setNotebookOpen(true)
                      }}
                      className="py-1 font-semibold text-[#F1C27A] underline decoration-[#F1C27A]/50 underline-offset-4 hover:decoration-[#F1C27A]"
                    >
                      What makes a strong answer?
                    </button>
                  )}
                  {speech.error && <span role="alert" className="text-red-200">{speech.error}</span>}
                </div>
              )}
              <div className="flex items-end gap-2 rounded-2xl bg-[#FBF6EC] p-1.5 text-stone-900 focus-within:ring-2 focus-within:ring-[#F1C27A]">
                {speech.supported && (
                  <button
                    onClick={() => (speech.listening ? speech.stop() : speech.start(text))}
                    aria-label={speech.listening ? 'Stop voice typing' : 'Speak your pitch'}
                    aria-pressed={speech.listening}
                    className={`rounded-xl p-2.5 ${speech.listening ? 'animate-pulse bg-red-700 text-white' : 'text-stone-700 hover:bg-stone-200'}`}
                  >
                    <IconMic size={19} />
                  </button>
                )}
                <textarea
                  ref={inputRef}
                  aria-label="Your pitch or answer"
                  rows={1}
                  maxLength={4000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      void pitch(false)
                    }
                  }}
                  placeholder={speech.listening ? 'Listening…' : plan?.question ? 'Answer with numbers…' : 'Describe your project…'}
                  className="max-h-[200px] min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2 text-base leading-relaxed outline-none placeholder:text-stone-500"
                />
                <button
                  onClick={() => pitch(false)}
                  disabled={!text.trim() || !!waiting}
                  aria-label="Send"
                  className="rounded-xl bg-stone-900 p-3 text-white hover:bg-stone-700 disabled:bg-stone-300 disabled:text-stone-500"
                >
                  <IconSend size={17} />
                </button>
              </div>
              <p className="mt-2 text-center text-xs text-[#B5A594]">
                The Dragons are AI characters, not the real people. They can be wrong, so check facts yourself.
              </p>
            </div>
          </div>
        </main>

        {/* The notebook: beside the table on a laptop, a sheet on a phone */}
        {notebookOpen && (
          <div aria-hidden onClick={() => setNotebookOpen(false)} className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
        )}
        <aside
          aria-label="Notebook"
          className={`fixed inset-x-0 bottom-0 z-50 h-[82dvh] overflow-hidden rounded-t-3xl shadow-2xl transition-[transform,visibility] duration-300 lg:visible lg:static lg:z-auto lg:h-auto lg:min-h-0 lg:translate-y-0 lg:rounded-none lg:rounded-tl-3xl lg:transition-none ${
            notebookOpen ? 'visible translate-y-0' : 'invisible translate-y-full'
          }`}
        >
          <Notebook
            tab={tab}
            onTab={setTab}
            notes={notes}
            openNoteId={openNoteId}
            onOpenNote={setOpenNoteId}
            onAsk={(q) => explain(q, '', 'question')}
            onFollowUp={followUp}
            onRetry={(note, parent) => void fetchNote(note, parent)}
            onTerm={(term, context) => explain(term, context, 'meaning')}
            hinglish={hinglish}
            onHinglish={setHinglish}
            plan={plan}
            doneSteps={session.doneSteps}
            onToggleStep={(task) =>
              setSession((s) => ({
                ...s,
                doneSteps: s.doneSteps.includes(task) ? s.doneSteps.filter((t) => t !== task) : [...s.doneSteps, task]
              }))
            }
            assessment={assessment}
            onClose={() => setNotebookOpen(false)}
          />
        </aside>
      </div>

      <SelectionMenu onPick={explain} />
    </div>
  )
}

function Opening({ onTemplate, onSample }: { onTemplate: () => void; onSample: (text: string) => void }) {
  return (
    <div className="pt-2">
      <h2 className="font-display text-3xl font-medium leading-tight text-[#FFF7EA] sm:text-4xl">
        The floor is yours. What are you building?
      </h2>
      <p className="mt-3 max-w-xl text-base leading-relaxed text-[#DCCBB6]">
        One Dragon answers at a time and pushes on the weakest part. You start at zero and earn your score with proof,
        not promises.
      </p>
      <button onClick={onTemplate} className="mt-5 rounded-xl bg-[#F1C27A] px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-[#F8D59C]">
        Help me structure my pitch
      </button>
      <p className="mt-8 text-sm text-[#CDBBA6]">Or see how it works with an example:</p>
      <ul className="mt-1 divide-y divide-white/10">
        {SAMPLE_PITCHES.map((s) => (
          <li key={s.title}>
            <button onClick={() => onSample(s.text)} className="flex w-full items-baseline justify-between gap-4 py-3 text-left hover:text-[#FFF7EA]">
              <span className="text-base font-semibold">{s.title}</span>
              <span className="text-sm text-[#CDBBA6]">{s.note}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function DragonReply({
  message, session, typing, onTyped, onTerm
}: {
  message: Message
  session: Session
  typing: boolean
  onTyped: () => void
  onTerm: (term: string) => void
}) {
  const [shown, setShown] = useState(typing ? 0 : Infinity)
  const finished = shown >= message.content.length

  // New replies appear word by word. Selecting or clicking still works while they do.
  useEffect(() => {
    if (!typing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(Infinity)
    const timer = setInterval(() => {
      setShown((n) => {
        const next = message.content.indexOf(' ', n + 6)
        if (next < 0) clearInterval(timer)
        return next < 0 ? Infinity : next
      })
    }, 28)
    return () => clearInterval(timer)
  }, [typing, message.content])

  useEffect(() => {
    if (typing) onTyped()
  }, [typing, finished, onTyped])

  const dragon = dragonById(message.dragonId)
  return (
    <article className="flex gap-3.5">
      <DragonMark id={dragon.id} size={38} />
      <div className="min-w-0 flex-1 text-base leading-relaxed">
        <p className="mb-1 font-semibold text-[#FFF7EA]">
          {dragon.name} <span className="ml-1 text-sm font-normal text-[#CDBBA6]">{DRAGON_FOCUS[dragon.id]}</span>
        </p>
        <div data-explainable>
          <p className="whitespace-pre-line">
            <ExplainableText text={message.content.slice(0, shown)} terms={message.terms} onTerm={onTerm} />
          </p>
          {finished && message.question && (
            <p className="mt-3 font-display text-xl leading-snug text-[#FFF7EA]">
              <ExplainableText text={message.question} terms={message.terms} onTerm={onTerm} />
            </p>
          )}
          {finished && message.votes && <Verdict message={message} session={session} />}
        </div>
      </div>
    </article>
  )
}
