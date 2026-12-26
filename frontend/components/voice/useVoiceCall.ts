import { useCallback, useEffect, useRef, useState } from 'react'
import { request, toHistory } from '../pitch/api'
import type { NotebookTab } from '../pitch/Notebook'
import { newSessionId, openSteps, type NumbersAction, type Room, type Session } from '../pitch/types'
import type { Call, CallState, ConnectAnswer } from './call'

/** Off unless the site switches it on. Then nothing here asks for a microphone or loads any voice code. */
export const VOICE_ENABLED = process.env.NEXT_PUBLIC_VOICE_ENABLED === '1'

export type Language = 'en' | 'hi'
type Phase = 'idle' | 'error' | CallState

const loadCall = () => import('./call')
/** How long new numbers wait for the ring of Mira's screen action before they are drawn anyway */
const HOLD_MS = 1600
const FIND_MS = 4000

interface Live {
  call?: Call
  sessionId: string
  /** The call this page started. If the server is at another one, this page is out of date. */
  generation?: number
  room?: Room
  asked: number
  answered: number
  waiting: (() => void)[]
  hold?: ReturnType<typeof setTimeout>
  /** The microphone is open and the server has been asked for a call */
  requested: boolean
}

/** A voice call for the pitch on the screen. `onRoom` receives what the server knows after every change. */
export function useVoiceCall({
  session, onRoom, onOpen
}: {
  session: Session
  onRoom: (room: Room, showNumbers: boolean) => void
  onOpen: (tab: NotebookTab) => void
}) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [problem, setProblem] = useState('')
  const [caption, setCaption] = useState<{ who: 'you' | 'mira'; text: string } | null>(null)
  const [hint, setHint] = useState('')
  const [blocked, setBlocked] = useState(false)
  const [muted, setMuted] = useState(false)
  const live = useRef<Live | null>(null)
  // The call outlives many renders, so it always reads the newest of these
  const latest = useRef({ session, onRoom, onOpen })
  latest.current = { session, onRoom, onOpen }

  const show = useCallback((me: Live, room: Room, numbers: boolean) => {
    me.room = room
    if (live.current === me) latest.current.onRoom(room, numbers)
  }, [])

  const reveal = useCallback((me: Live) => {
    clearTimeout(me.hold)
    me.hold = undefined
    if (me.room) show(me, me.room, true)
  }, [show])

  /** Hangs up everywhere: here, at Voqalize and on our server. What was said stays in the pitch. */
  const hangUp = useCallback(async (after: { phase: 'idle' | 'error'; problem?: string }) => {
    const me = live.current
    if (!me) return
    clearTimeout(me.hold)
    if (me.room) latest.current.onRoom(me.room, true)
    live.current = null
    me.waiting.forEach((go) => go())
    setPhase(after.phase)
    setProblem(after.problem ?? '')
    setCaption(null)
    setHint('')
    setBlocked(false)
    setMuted(false)
    await me.call?.close()
    if (!me.requested) return
    try {
      const room = await request<Room>('POST', '/api/voice/end', { session_id: me.sessionId })
      if (!live.current && latest.current.session.sessionId === me.sessionId) latest.current.onRoom(room, true)
    } catch {
      // The call was over already. The page has everything up to its last refresh.
    }
  }, [])

  const refresh = useCallback(async (me: Live) => {
    const ask = ++me.asked
    let room: Room
    try {
      room = await request<Room>('GET', `/api/voice/room?session_id=${me.sessionId}`)
    } catch {
      return // the next change asks again
    }
    if (live.current !== me || ask < me.answered) return
    me.answered = ask
    me.generation ??= room.generation
    if (room.generation !== me.generation) {
      return void hangUp(room.live
        ? { phase: 'error', problem: 'This pitch is on a call in another tab.' }
        : { phase: 'idle', problem: 'The call has ended. You can go on by typing.' })
    }
    const before = me.room?.ledger.revision ?? latest.current.session.ledger?.revision ?? 0
    const held = me.hold !== undefined
    if (room.ledger.revision > before && !held) me.hold = setTimeout(() => reveal(me), HOLD_MS)
    show(me, room, me.hold === undefined)
    me.waiting.splice(0).forEach((go) => go())
  }, [hangUp, reveal, show])

  const start = useCallback(async (language: Language) => {
    if (live.current) return // a second click, or a call that is still starting
    const { session } = latest.current
    const me: Live = { sessionId: session.sessionId ?? newSessionId(), asked: 0, answered: 0, waiting: [], requested: false }
    live.current = me
    setPhase('connecting')
    setProblem('')
    const mine = <A extends unknown[]>(then: (...args: A) => void) => (...args: A) => {
      if (live.current === me) then(...args)
    }
    try {
      const { Call } = await loadCall()
      if (live.current !== me) return
      me.call = new Call(
        {
          state: mine(setPhase),
          caption: mine((who, text) => setCaption({ who, text })),
          hint: mine(setHint),
          blocked: mine(setBlocked),
          updated: mine(() => void refresh(me)),
          over: mine((why) => void hangUp(why ? { phase: 'error', problem: why } : { phase: 'idle', problem: 'The call has ended. You can go on by typing.' }))
        },
        {
          has: async (revision) => {
            for (const end = Date.now() + FIND_MS; Date.now() < end && live.current === me; ) {
              if (me.room && me.room.ledger.revision >= revision) return me.room.ledger.revision === revision
              void refresh(me)
              await new Promise<void>((go) => {
                me.waiting.push(go)
                setTimeout(go, 500)
              })
            }
            return false
          },
          reveal: mine(() => reveal(me)),
          open: mine((tab) => latest.current.onOpen(tab))
        }
      )
      await me.call.start(async () => {
        me.requested = true
        const answer = await request<ConnectAnswer>('POST', '/api/voice/connect', {
          session_id: me.sessionId,
          language,
          memory: session.memory,
          history: toHistory(session.messages),
          open_tasks: openSteps(session).map((s) => s.task).slice(0, 10)
        })
        await refresh(me)
        return answer
      })
      if (live.current === me) void refresh(me)
    } catch (e) {
      if (live.current === me) void hangUp({ phase: 'error', problem: (e as Error).message })
    }
  }, [hangUp, refresh, reveal])

  // Leaving the page or this pitch ends the call, also in the middle of connecting
  useEffect(() => {
    const leave = () => {
      const me = live.current
      if (!me) return
      live.current = null
      clearTimeout(me.hold)
      void me.call?.close()
      if (me.requested) {
        void fetch('/api/voice/end', {
          method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: me.sessionId })
        }).catch(() => {})
      }
      setPhase('idle')
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      leave()
    }
  }, [])

  const active = phase !== 'idle' && phase !== 'error'
  return {
    phase, active, problem, caption, hint, blocked, muted, start,
    prepare: () => void loadCall().catch(() => {}),
    end: () => hangUp({ phase: 'idle' }),
    dismiss: () => {
      setPhase('idle')
      setProblem('')
    },
    toggleMute: () => {
      live.current?.call?.mute(!muted)
      setMuted(!muted)
    },
    hear: () => live.current?.call?.hear(),
    /** Typed words during a call */
    send: async (text: string) => {
      if (!live.current?.call) throw new Error('The call has ended.')
      await live.current.call.send(text)
    },
    /** The buttons beside the numbers during a call */
    changeNumbers: async (change: NumbersAction) => {
      const me = live.current
      if (!me) throw new Error('The call has ended.')
      const room = await request<Room>('POST', '/api/voice/numbers', {
        ...change, revision: latest.current.session.ledger?.revision ?? 0, session_id: me.sessionId
      })
      clearTimeout(me.hold)
      me.hold = undefined
      me.answered = ++me.asked
      show(me, room, true)
    }
  }
}

export type VoiceCall = ReturnType<typeof useVoiceCall>
