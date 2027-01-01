import type { Note, Session } from './types'
import { emptySession, newId } from './types'

const KEY = 'dragon-tank-pitches-v2'
const OLD_KEY = 'dragon-tank-session-v1'
const LIMIT = 20

/** A page closed in the middle of a request leaves notes that will never finish. */
const settle = (note: Note): Note => ({
  ...note,
  ...(note.status === 'loading' ? { status: 'error' as const, error: 'This was interrupted.' } : {}),
  followUps: (note.followUps ?? []).map(settle)
})

const isSession = (s: any) => s && Array.isArray(s.messages) && s.messages.length > 0

export function listPitches(): Session[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null')
    const all = (Array.isArray(saved) ? saved : []).filter(isSession)
    if (isSession(old)) all.push({ ...old, id: newId(), updatedAt: Date.now() })
    const sessions = all.map((s) => ({ ...emptySession(), ...s, notes: (s.notes ?? []).map(settle) }))
    if (old) {
      localStorage.setItem(KEY, JSON.stringify(sessions))
      localStorage.removeItem(OLD_KEY)
    }
    return sessions.sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

export const loadPitch = (id: string) => listPitches().find((s) => s.id === id)

function store(sessions: Session[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(sessions))
  } catch {
    // Private browsing or full storage: the pitch simply is not remembered
  }
}

export function savePitch(session: Session) {
  if (!session.messages.some((m) => m.role === 'founder')) return
  store([{ ...session, updatedAt: Date.now() }, ...listPitches().filter((s) => s.id !== session.id)].slice(0, LIMIT))
}

export function deletePitch(id: string) {
  const gone = loadPitch(id)
  store(listPitches().filter((s) => s.id !== id))
  if (gone) forgetCalls([gone])
}

/** What our server still holds from a voice call goes too. Without one, the server simply has nothing to remove. */
function forgetCalls(sessions: Session[]) {
  if (process.env.NEXT_PUBLIC_VOICE_ENABLED !== '1') return
  for (const s of sessions) {
    if (!s.sessionId || !s.messages.some((m) => m.dragonId === 'mira')) continue
    void fetch('/api/voice/forget', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: s.sessionId })
    }).catch(() => {})
  }
}

export function deleteAllPitches() {
  forgetCalls(listPitches())
  localStorage.removeItem(KEY)
  localStorage.removeItem(OLD_KEY)
}

// The language a student chose, for every later pitch in this browser
const HINGLISH = 'dragon-tank-hinglish'
export function prefersHinglish() {
  try {
    return localStorage.getItem(HINGLISH) === '1'
  } catch {
    return false
  }
}
export function rememberHinglish(on: boolean) {
  try {
    localStorage.setItem(HINGLISH, on ? '1' : '0')
  } catch {
    // Private browsing: it simply is not remembered
  }
}

export function pitchName(session: Session) {
  if (session.project.name) return String(session.project.name)
  const first = session.messages.find((m) => m.role === 'founder')?.content.replace(/^Who has the problem: /, '').split('\n')[0] ?? ''
  return first.length > 60 ? `${first.slice(0, 57)}…` : first || 'Untitled project'
}
