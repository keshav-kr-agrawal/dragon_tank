'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Mic, NotebookPen, Plus, X } from 'lucide-react'
import { IconMic, IconSend } from './IshaanIcons'
import { askExplain, askKit, changeNumbers, sendPitch } from './pitch/api'
import { DragonAvatar, Mood } from './pitch/DragonFace'
import DragonPanel from './pitch/DragonPanel'
import { DRAGON_FOCUS, dragonById, firstName, MIRA } from './pitch/dragons'
import ExplainableText from './pitch/ExplainableText'
import LanguageSwitch from './pitch/LanguageSwitch'
import Notebook, { NotebookTab } from './pitch/Notebook'
import { NumbersStrip, OfferCard } from './pitch/NumbersPage'
import PitchBuilder from './pitch/PitchBuilder'
import SelectionMenu from './pitch/SelectionMenu'
import { loadPitch, prefersHinglish, rememberHinglish, savePitch } from './pitch/storage'
import { Assessment, emptySession, ExplainMode, Message, newId, newSessionId, Note, NumbersAction, PILLARS, Room, Session } from './pitch/types'
import { joinedClass } from './classes/data'
import { useSpeech } from './pitch/useSpeech'
import Verdict, { PrintReport } from './pitch/Verdict'
import { Language, useVoiceCall, VOICE_ENABLED } from './voice/useVoiceCall'
import { CallProblem, StartCall, VoiceBar } from './voice/VoiceBar'

const SAMPLE_PITCHES = [
  {
    title: 'Late-night hostel snacks',
    note: 'Real sales',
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

const DONT_KNOW = 'I don’t know this yet. How can I find out this week?'
const VOTE_PAUSE = 1300

/** What an answer did to the score, area by area */
function compare(before: Assessment | null, after: Assessment): Message['change'] {
  const moved = PILLARS.map(({ id, label }) => ({
    label,
    by: Math.round(((after.pillars[id].score ?? 0) - (before?.pillars[id].score ?? 0)) * 10) / 10
  })).filter((m) => m.by !== 0)
  return { from: before?.score ?? null, to: after.score, moved: before ? moved : [] }
}

/** What was said in a call, as messages of the conversation */
function callMessages(room: Room, score: number | null): Message[] {
  return room.spoken.map((m) => {
    const change = m.score !== undefined && !m.votes ? { from: score, to: m.score, moved: [] } : undefined
    score = m.score ?? score
    return {
      id: m.id, role: m.role, content: m.content, change, view: m.view,
      ...(m.role === 'dragon' ? { dragonId: MIRA.id } : {}),
      ...(m.votes ? { votes: m.votes, score: m.score, verdict: m.verdict } : {})
    }
  })
}

const moodOf = (message?: Message): Mood => {
  if (!message?.change) return 'neutral'
  const { from, to } = message.change
  if (from !== null && to > from) return 'pleased'
  return to < 50 || (from !== null && to < from) ? 'hard' : 'neutral'
}

interface PitchBoardroomProps {
  /** A saved pitch to continue */
  pitchId?: string
  /** Text to place in the pitch box, for example the numbers from the calculator */
  draft?: string
  onNewPitch: () => void
  onBackToHome: () => void
}

export default function PitchBoardroom({ pitchId, draft, onNewPitch, onBackToHome }: PitchBoardroomProps) {
  const [session, setSession] = useState<Session>(emptySession)
  const [loaded, setLoaded] = useState(false)
  const [text, setText] = useState(draft ?? '')
  const [building, setBuilding] = useState(false)
  const [target, setTarget] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<'answer' | 'verdict' | null>(null)
  const [error, setError] = useState<{ message: string; final: boolean } | null>(null)
  const [typingId, setTypingId] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(Infinity) // how many Dragons have voted on screen

  const [tab, setTab] = useState<NotebookTab>('notes')
  const [notebookOpen, setNotebookOpen] = useState(false) // only matters on small screens
  const [openNoteId, setOpenNoteId] = useState<string | null>(null)
  const [hinglish, setHinglish] = useState(false)
  const [kitStatus, setKitStatus] = useState<'idle' | 'loading'>('idle')
  const [kitError, setKitError] = useState('')
  const [numbersStatus, setNumbersStatus] = useState({ busy: false, error: '' })
  const [offeringCall, setOfferingCall] = useState(false)

  const floorRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const generation = useRef(0) // answers that arrive after leaving this pitch are ignored
  const speech = useSpeech(setText)
  const beforeCall = useRef<Session | null>(null)
  const callLanguage = useRef<Language>('en')

  const { messages, assessment, plan, notes } = session
  const answers = messages.filter((m) => m.role === 'founder').length
  const hasPitched = answers > 0
  const latest = messages[messages.length - 1]
  const lastReply = latest?.role === 'dragon' ? latest : undefined
  const latestVotes = lastReply?.votes ?? []
  const lastVerdictId = [...messages].reverse().find((m) => m.votes)?.id

  // During a call the server holds the pitch. The page adds what was said to the messages from before the call.
  const showRoom = (room: Room, showNumbers: boolean) => {
    const before = beforeCall.current
    if (!before) return
    const scored = room.spoken.filter((m) => m.score !== undefined).map((m) => m.score!)
    setSession((s) => ({
      ...s,
      sessionId: room.session_id,
      messages: [...before.messages, ...callMessages(room, before.assessment?.score ?? null)],
      project: room.project,
      assessment: room.assessment.judged ? room.assessment : s.assessment,
      plan: room.plan ?? s.plan,
      scores: [...before.scores, ...scored],
      receipt: room.receipt ?? s.receipt,
      memory: room.memory,
      ledger: showNumbers ? room.ledger : s.ledger
    }))
  }
  const openPage = (page: NotebookTab) => {
    setTab(page)
    // On a phone the numbers are in the strip already, so the conversation stays in view
    if (page !== 'numbers' || window.matchMedia('(min-width: 1024px)').matches) setNotebookOpen(true)
  }
  const call = useVoiceCall({ session, onRoom: showRoom, onOpen: openPage })
  // When a call ends, the conversation says why. On a phone the notebook would hide that.
  useEffect(() => {
    if (!call.active) setNotebookOpen(false)
  }, [call.active])
  const startCall = (language: Language = callLanguage.current) => {
    if (waiting || numbersStatus.busy || call.active) return
    speech.stop()
    setTimeout(() => window.getSelection()?.removeAllRanges(), 400) // the second click of a double click selects text
    callLanguage.current = language
    beforeCall.current = session
    setOfferingCall(false)
    setBuilding(false)
    setError(null)
    setRevealed(Infinity)
    void call.start(language)
  }

  useEffect(() => setHinglish(prefersHinglish()), [])
  const chooseLanguage = (on: boolean) => {
    setHinglish(on)
    rememberHinglish(on)
  }

  useEffect(() => {
    const saved = pitchId ? loadPitch(pitchId) : undefined
    if (saved) {
      // The page was closed before the Dragons answered: give the words back
      const last = saved.messages[saved.messages.length - 1]
      if (last.role === 'founder') {
        saved.messages = saved.messages.slice(0, -1)
        setText(last.content)
      }
      setSession(saved)
      setOpenNoteId(saved.notes[0]?.id ?? null)
      setTab('plan')
    }
    setLoaded(true)
    return () => {
      generation.current++
    }
  }, [pitchId])

  // Remember the pitch, and give it an address so a refresh comes back here
  useEffect(() => {
    if (!loaded || !session.messages.some((m) => m.role === 'founder')) return
    savePitch(session)
    const address = `?view=pitch&id=${session.id}`
    if (window.location.search !== address) window.history.replaceState({}, '', address)
  }, [session, loaded])

  // Show the newest message. If it is taller than the floor, start at its first line.
  const scrollToEnd = useCallback(() => {
    const floor = floorRef.current
    if (!floor) return
    const items = floor.querySelectorAll('[data-message]')
    const newest = items[items.length - 1]
    const end = floor.scrollHeight - floor.clientHeight
    const start = newest
      ? newest.getBoundingClientRect().top - floor.getBoundingClientRect().top + floor.scrollTop - 16
      : end
    floor.scrollTo({ top: Math.min(start, end) })
  }, [])
  useEffect(scrollToEnd, [messages.length, waiting, error, scrollToEnd])

  // The Dragons vote one after another
  useEffect(() => {
    if (revealed === Infinity) return
    if (revealed >= latestVotes.length) return setRevealed(Infinity)
    const timer = setTimeout(() => setRevealed((n) => n + 1), VOTE_PAUSE)
    return () => clearTimeout(timer)
  }, [revealed, latestVotes.length])
  useEffect(() => {
    if (lastReply?.votes && lastReply.id === typingId) {
      const floor = floorRef.current
      if (!floor) return
      // The score is the moment that counts, so it lands at the top of the screen, also on a small phone
      const score = [...floor.querySelectorAll('[data-score-card]')].pop()
      const top = revealed === Infinity && score
        ? score.getBoundingClientRect().top - floor.getBoundingClientRect().top + floor.scrollTop - 16
        : floor.scrollHeight
      floor.scrollTo({ top, behavior: 'smooth' })
    }
  }, [revealed, lastReply, typingId])

  // The box grows with the text
  useEffect(() => {
    const box = inputRef.current
    if (!box) return
    box.style.height = 'auto'
    box.style.height = `${Math.min(box.scrollHeight, 180)}px`
  }, [text, building])

  useEffect(() => {
    if (!notebookOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNotebookOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [notebookOpen])

  const openNotebook = (page: NotebookTab) => {
    setTab(page)
    setNotebookOpen(true)
  }

  // ---------------------------------------------------------------------------
  // Pitching
  // ---------------------------------------------------------------------------
  const pitch = async (words: string, options: { final?: boolean; test?: Session['tests'][number] } = {}) => {
    const said = words.trim()
    const final = Boolean(options.final)
    if (waiting || numbersStatus.busy || (!final && !said)) return
    speech.stop()
    setError(null)
    if (call.active) {
      // In a call Mira answers typed words too. They go the same way as spoken ones, so nothing is answered twice.
      try {
        await call.send(final ? 'Give me the final verdict.' : said)
        if (said === text.trim()) setText('')
        if (options.test) setSession((s) => ({ ...s, tests: [...s.tests, options.test!] }))
      } catch {
        setError({ message: 'That could not be sent to Mira. Please try again.', final })
      }
      return
    }
    setBuilding(false)
    setNotebookOpen(false)
    setRevealed(Infinity)
    setWaiting(final ? 'verdict' : 'answer')
    const run = generation.current
    const before = session
    const founderMessage: Message = { id: newId(), role: 'founder', content: said }
    if (said) {
      if (said === text.trim()) setText('')
      setSession((s) => ({ ...s, messages: [...s.messages, founderMessage] }))
    }

    try {
      const turn = await sendPitch(before, said, final ? null : target, final, hinglish)
      if (run !== generation.current) return
      const reply: Message = {
        id: newId(),
        role: 'dragon',
        dragonId: turn.speaker_id,
        content: turn.reply,
        question: turn.question,
        terms: turn.key_terms,
        calculator: turn.calculator || undefined,
        ...(turn.votes.length
          ? { votes: turn.votes, score: turn.assessment.score, verdict: turn.assessment.verdict }
          : turn.kind === 'turn' ? { change: compare(before.assessment, turn.assessment) } : {})
      }
      const judged = turn.kind === 'turn'
      const newNumbers = turn.ledger.revision !== (before.ledger?.revision ?? 0)
      setTypingId(reply.id)
      if (turn.votes.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setRevealed(0)
      setSession((s) => ({
        ...s,
        sessionId: turn.session_id,
        messages: [...s.messages, reply],
        project: turn.project,
        assessment: turn.assessment.judged ? turn.assessment : s.assessment,
        plan: turn.plan ?? s.plan,
        scores: judged ? [...s.scores, turn.assessment.score] : s.scores,
        receipt: final ? turn.receipt : s.receipt,
        memory: turn.memory,
        ledger: turn.ledger,
        tests: options.test ? [...s.tests, options.test] : s.tests
      }))
      if (turn.show_report) openNotebook('score')
      else if (turn.votes.length ? !before.notes.length : newNumbers || !judged) setTab(turn.votes.length ? 'score' : 'numbers')
      else if (!before.notes.length) setTab('plan')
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

  // ---------------------------------------------------------------------------
  // The calculator's buttons
  // ---------------------------------------------------------------------------
  const editNumbers = async (change: NumbersAction) => {
    if (waiting || numbersStatus.busy) return
    const run = generation.current
    setNumbersStatus({ busy: true, error: '' })
    try {
      if (call.active) await call.changeNumbers(change)
      else {
        const sessionId = session.sessionId ?? newSessionId()
        const done = await changeNumbers({ ...session, sessionId }, change)
        if (run !== generation.current) return
        setSession((s) => ({
          ...s, sessionId, memory: done.memory, ledger: done.ledger, project: done.project,
          assessment: done.assessment.judged ? done.assessment : s.assessment
        }))
      }
      if (run === generation.current) setNumbersStatus({ busy: false, error: '' })
    } catch (e) {
      if (run === generation.current) setNumbersStatus({ busy: false, error: (e as Error).message })
    }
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
        // An answer from the built-in word list was general, so ask again
        n.answer?.source !== 'glossary' &&
        (mode !== 'question' || n.context === context)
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

  const makeKit = async () => {
    const run = generation.current
    setKitStatus('loading')
    setKitError('')
    try {
      const kit = await askKit(session)
      if (run === generation.current) setSession((s) => ({ ...s, kit, kitTurn: session.scores.length }))
    } catch (e) {
      setKitError((e as Error).message)
    } finally {
      setKitStatus('idle')
    }
  }

  const offer = session.ledger?.offers.at(-1)
  const hasNumbers = Object.values((session.ledger?.preview ?? session.ledger?.baseline)?.values ?? {}).some((v) => v !== null)
  const busy = !!waiting || numbersStatus.busy

  return (
    <>
      <PrintReport session={session} />
      <div className="pitch-room flex h-[100dvh] flex-col overflow-hidden bg-white text-ink print:hidden">
        <header className="flex items-center gap-1.5 border-b border-line px-2 py-2 sm:gap-2 sm:px-5">
          <button onClick={onBackToHome} aria-label="Back to home" className="rounded-xl p-2.5 hover:bg-surface">
            <ArrowLeft size={18} />
          </button>
          <h1 className={`font-display text-xl font-bold ${assessment ? 'sr-only sm:not-sr-only' : ''}`}>
            Dragon Tank
          </h1>
          {assessment && (
            <button
              onClick={() => openNotebook('score')}
              data-stage-thing="Score tab"
              aria-label={`Your score is ${assessment.score} out of 100. See why`}
              className="flex items-baseline gap-1 rounded-xl px-2.5 py-1 hover:bg-surface sm:ml-2"
            >
              <span className="font-display text-2xl font-bold">{assessment.score}</span>
              <span className="text-sm text-muted">/ 100</span>
            </button>
          )}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {hasPitched && (
              <button onClick={onNewPitch} aria-label="Start a new pitch. This one stays saved" className="flex items-center gap-1.5 rounded-xl p-2.5 text-sm font-semibold hover:bg-surface">
                <Plus size={18} />
                <span className="hidden md:inline">New pitch</span>
              </button>
            )}
            <button
              onClick={() => pitch('', { final: true })}
              disabled={!hasPitched || busy || call.phase === 'connecting'}
              title={hasPitched ? 'All six Dragons vote: in or out' : 'Pitch first'}
              className="btn-primary !px-3.5 !py-2.5 !text-sm"
            >
              Final verdict
            </button>
            <button onClick={() => setNotebookOpen(true)} aria-label="Open notebook" className="rounded-xl p-2.5 hover:bg-surface lg:hidden">
              <NotebookPen size={18} />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_470px]">
          <main className="flex min-h-0 min-w-0 flex-col">
            {call.active ? <VoiceBar call={call} view={lastReply?.view} /> : <DragonPanel
              target={target}
              onTarget={(id) => {
                setTarget(id)
                inputRef.current?.focus()
              }}
              thinking={!!waiting}
              speaker={lastReply?.dragonId}
              speakerMood={moodOf(lastReply)}
              votes={waiting ? [] : latestVotes.slice(0, revealed)}
            />}
            {session.ledger && hasNumbers && <NumbersStrip ledger={session.ledger} project={session.project} inCall={call.active} onOpen={() => openNotebook('numbers')} />}

            {/* The floor */}
            <div ref={floorRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
              <div className="mx-auto max-w-2xl space-y-7">
                {loaded && !hasPitched && !waiting && !call.active && !offeringCall &&
                  (building ? (
                    <PitchBuilder onDone={(p) => void pitch(p)} onCancel={() => setBuilding(false)} />
                  ) : (
                    <Opening
                      hinglish={hinglish}
                      onHinglish={chooseLanguage}
                      onBuild={() => setBuilding(true)}
                      onType={() => inputRef.current?.focus()}
                      onCall={VOICE_ENABLED ? () => setOfferingCall(true) : undefined}
                      onSample={(sample) => {
                        setText(sample)
                        inputRef.current?.focus()
                      }}
                    />
                  ))}

                {messages.map((m) => {
                  if (m.role === 'founder') {
                    return (
                      <div key={m.id} data-message className="ml-auto w-fit max-w-[88%] whitespace-pre-line rounded-2xl rounded-br-md bg-[#ECEEF2] px-4 py-3 text-base leading-relaxed [overflow-wrap:anywhere]">
                        {m.content}
                      </div>
                    )
                  }
                  const onTerm = (term: string) => explain(term, [m.content, m.question].filter(Boolean).join(' '), 'meaning')
                  return (
                    <div key={m.id} data-message>
                      {m.votes ? (
                        <Verdict
                          message={m}
                          session={session}
                          revealed={m.id === latest.id ? revealed : Infinity}
                          onSkip={() => setRevealed(Infinity)}
                          onSession={m.id === lastVerdictId ? (change) => setSession((s) => ({ ...s, ...change })) : undefined}
                          onKit={() => openNotebook('kit')}
                          onPlan={() => openNotebook('plan')}
                        >
                          <p data-explainable><ExplainableText text={m.content} terms={m.terms} onTerm={onTerm} /></p>
                        </Verdict>
                      ) : (
                        <DragonReply message={m} typing={m.id === typingId} onTyped={scrollToEnd} onTerm={onTerm} onScore={() => openNotebook('score')} />
                      )}
                    </div>
                  )
                })}

                {offer?.status === 'open' && !waiting && <OfferCard offer={offer} busy={busy} onChange={(c) => void editNumbers(c)} />}

                {offeringCall && !call.active && (
                  <StartCall
                    call={call}
                    onStart={startCall}
                    onClose={() => {
                      setOfferingCall(false)
                      setTimeout(() => inputRef.current?.focus())
                    }}
                  />
                )}
                {!offeringCall && (
                  <CallProblem
                    call={call}
                    onRetry={() => startCall()}
                    onClose={() => {
                      call.dismiss()
                      inputRef.current?.focus()
                    }}
                  />
                )}

                {answers >= 4 && lastReply && !lastReply.votes && !waiting && !call.active && (
                  <p className="border-t border-line pt-4 text-[15px] text-muted">
                    The Dragons have heard enough to vote.{' '}
                    <button onClick={() => pitch('', { final: true })} className="py-1 font-semibold underline underline-offset-4">
                      Hear the verdict
                    </button>{' '}
                    or keep answering to raise your score.
                  </p>
                )}

                {waiting && (
                  <p role="status" className="flex items-center gap-3 text-base text-muted">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-ink" />
                    {waiting === 'verdict'
                      ? 'The Dragons are deciding…'
                      : target
                        ? `${firstName(target)} is thinking about what you said…`
                        : 'The Dragons are thinking about what you said…'}
                  </p>
                )}

                {error && (
                  <div role="alert" className="rounded-xl bg-[#FBE0DE] px-4 py-3 text-base text-[#5F120C]">
                    <p>{error.message}</p>
                    <button onClick={() => pitch(error.final ? '' : text, { final: error.final })} className="mt-1 py-1 font-semibold underline underline-offset-4">
                      Try again
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* The student's side of the table */}
            {!(building && !hasPitched) && (
              <div className="shrink-0 px-3 pb-3 pt-1 sm:px-8">
                <div className="mx-auto max-w-2xl">
                  {!call.active && (target || (!waiting && (lastReply?.question || (VOICE_ENABLED && hasPitched && !offeringCall)))) && (
                    <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 py-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                      {VOICE_ENABLED && hasPitched && !waiting && !offeringCall && (
                        <button onClick={() => setOfferingCall(true)} className="chip"><Mic size={15} /> Talk to Mira</button>
                      )}
                      {target && (
                        <button onClick={() => setTarget(null)} className="chip !border-ink">
                          To {firstName(target)} <X size={14} aria-label="Remove" />
                        </button>
                      )}
                      {lastReply?.question && !waiting && (
                        <>
                          <button onClick={() => openNotebook('plan')} className="chip">How do I answer this?</button>
                          <button
                            onClick={() =>
                              explain(
                                `What did ${firstName(lastReply.dragonId)} just say, in simple words?`,
                                `${lastReply.content} ${lastReply.question}`,
                                'question'
                              )
                            }
                            className="chip"
                          >
                            Say it simply
                          </button>
                          <button onClick={() => pitch(DONT_KNOW)} className="chip">I don’t know</button>
                        </>
                      )}
                    </div>
                  )}
                  <div className="flex items-end gap-1 rounded-2xl border border-[#8A919E] bg-white p-1.5 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
                    {speech.supported && !call.active && (
                      <button
                        onClick={() => (speech.listening ? speech.stop() : speech.start(text))}
                        aria-label={speech.listening ? 'Stop voice typing' : 'Speak your pitch'}
                        aria-pressed={speech.listening}
                        className={`rounded-xl p-3 ${speech.listening ? 'animate-pulse bg-red-600 text-white' : 'hover:bg-surface'}`}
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
                        // On a phone, Enter makes a new line and the button sends
                        const phone = window.matchMedia('(pointer: coarse)').matches
                        if (e.key === 'Enter' && !e.shiftKey && !phone && !e.nativeEvent.isComposing) {
                          e.preventDefault()
                          void pitch(text)
                        }
                      }}
                      placeholder={call.active ? 'Or type to Mira…' : speech.listening ? 'Listening…' : messages[messages.length - 1]?.votes ? 'Add proof or ask why…' : hasPitched ? 'Your answer…' : 'Describe your project…'}
                      className="max-h-[180px] min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-base leading-relaxed outline-none placeholder:text-muted"
                    />
                    <button
                      onClick={() => pitch(text)}
                      disabled={!text.trim() || busy || call.phase === 'connecting' || call.phase === 'reconnecting'}
                      aria-label="Send"
                      className="rounded-xl bg-ink p-3.5 text-white hover:bg-[#33373F] disabled:bg-line disabled:text-muted"
                    >
                      <IconSend size={17} />
                    </button>
                  </div>
                  <p role={speech.error ? 'alert' : undefined} className="mt-2 text-center text-xs text-muted">
                    {speech.error || (
                      <>
                        AI characters, not the real people. Check facts.{' '}
                        <a href="/privacy" target="_blank" className="underline underline-offset-2">Privacy</a>
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}
          </main>

          {/* The notebook: beside the table on a laptop, a sheet on a phone */}
          {notebookOpen && (
            <div aria-hidden onClick={() => setNotebookOpen(false)} className="fixed inset-0 z-40 bg-black/40 lg:hidden" />
          )}
          <aside
            aria-label="Notebook"
            className={`fixed inset-x-0 bottom-0 z-50 ${call.active ? 'h-[calc(100dvh-10rem)]' : 'h-[82dvh]'} overflow-hidden rounded-t-2xl transition-[transform,visibility] duration-300 lg:visible lg:static lg:z-auto lg:h-auto lg:min-h-0 lg:translate-y-0 lg:rounded-none lg:border-l lg:border-line lg:transition-none ${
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
              onHinglish={chooseLanguage}
              plan={plan}
              tests={session.tests}
              onReport={(task, result) => void pitch(`I did this test: ${task}\nWhat happened: ${result}`, { test: { task, result } })}
              busy={busy}
              numbers={{ ledger: session.ledger, project: session.project, ...numbersStatus, busy, onChange: (c) => void editNumbers(c) }}
              assessment={assessment}
              scores={session.scores}
              kit={{
                kit: session.kit,
                outdated: session.kitTurn !== session.scores.length,
                status: kitStatus,
                error: kitError,
                ready: Boolean(assessment) && !waiting,
                onMake: () => void makeKit()
              }}
              onClose={() => setNotebookOpen(false)}
            />
          </aside>
        </div>

        <SelectionMenu onPick={explain} />
      </div>
    </>
  )
}

function Opening({
  hinglish, onHinglish, onBuild, onType, onCall, onSample
}: {
  hinglish: boolean
  onHinglish: (on: boolean) => void
  onBuild: () => void
  onType: () => void
  /** Only where voice calls are switched on */
  onCall?: () => void
  onSample: (text: string) => void
}) {
  const [className, setClassName] = useState('')
  useEffect(() => setClassName(joinedClass()?.name ?? ''), [])
  return (
    <div>
      {className && <p className="mb-2 font-semibold text-muted">Pitching for {className}</p>}
      <h2 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
        They’re listening. What are you building?
      </h2>
      <p className="mt-3 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
        One Dragon answers at a time. They are hard on the idea, never on you. A low first score is normal, and it goes
        up when you bring proof.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] text-muted">
        The Dragons should speak <LanguageSwitch hinglish={hinglish} onHinglish={onHinglish} />
      </div>
      <div className="mt-6 flex flex-wrap gap-2.5">
        {onCall && <button onClick={onCall} className="btn-primary"><Mic size={17} /> Pitch out loud to Mira</button>}
        <button onClick={onBuild} className={onCall ? 'btn-secondary' : 'btn-primary'}>Help me pitch, 5 questions</button>
        <button onClick={onType} className="btn-secondary">I’ll type it myself</button>
      </div>
      <p className="mt-9 text-[15px] text-muted">Just looking? Try one of these:</p>
      <ul className="mt-1 divide-y divide-line">
        {SAMPLE_PITCHES.map((s) => (
          <li key={s.title}>
            <button onClick={() => onSample(s.text)} className="flex w-full items-baseline justify-between gap-4 py-3.5 text-left hover:underline">
              <span className="text-base font-semibold">{s.title}</span>
              <span className="text-right text-sm text-muted">{s.note}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function DragonReply({
  message, typing, onTyped, onTerm, onScore
}: {
  message: Message
  typing: boolean
  onTyped: () => void
  onTerm: (term: string) => void
  onScore: () => void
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

  return (
    <article className="flex gap-3 sm:gap-4">
      <DragonAvatar id={message.dragonId ?? ''} mood={moodOf(message)} />
      <div className="min-w-0 flex-1 text-base leading-relaxed">
        <p className="mb-1 font-semibold">
          {dragonById(message.dragonId).name}
          {message.view && DRAGON_FOCUS[message.view] && <span className="font-normal text-muted"> tests {DRAGON_FOCUS[message.view].tests.toLowerCase()}</span>}
        </p>
        {message.calculator && <p data-explainable className="mb-2 border-l-[3px] border-marigold pl-3 font-semibold">{message.calculator}</p>}
        <div data-explainable>
          <p className="whitespace-pre-line">
            <ExplainableText text={message.content.slice(0, shown)} terms={message.terms} onTerm={onTerm} />
          </p>
          {finished && message.question && (
            <p className="mt-3 font-display text-xl font-semibold leading-snug sm:text-[22px]">
              <ExplainableText text={message.question} terms={message.terms} onTerm={onTerm} />
            </p>
          )}
        </div>
        {finished && message.change && <ScoreChange change={message.change} onScore={onScore} />}
      </div>
    </article>
  )
}

/** The student sees at once what an answer was worth. */
function ScoreChange({ change, onScore }: { change: NonNullable<Message['change']>; onScore: () => void }) {
  const { from, to, moved } = change
  const headline =
    from === null ? `You start at ${to} out of 100`
      : to > from ? `Score up: ${from} → ${to}`
        : to < from ? `Score down: ${from} → ${to}`
          : `Score stays at ${to}`
  return (
    <button onClick={onScore} className="vote-in mt-4 rounded-lg border border-line px-3.5 py-2 text-left text-sm hover:border-ink">
      <span className={`font-bold ${from !== null && to > from ? 'text-[#0B6B32]' : from !== null && to < from ? 'text-[#A3211A]' : 'text-ink'}`}>
        {headline}
      </span>
      {moved.length > 0 && (
        <span className="text-muted">
          {'  '}
          {moved.map((m) => `${m.label} ${m.by > 0 ? '+' : '−'}${Math.abs(m.by)}`).join(', ')}
        </span>
      )}
    </button>
  )
}
