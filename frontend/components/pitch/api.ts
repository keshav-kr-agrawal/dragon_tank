import type { Explanation, ExplainMode, Kit, Message, NumbersAction, NumbersResponse, Project, Session, TurnResponse } from './types'
import { openSteps } from './types'
import { dragonById } from './dragons'

// Empty by default: Next.js forwards /api to the backend (see next.config.js)
const API_BASE = process.env.NEXT_PUBLIC_API_URL || ''

export async function request<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, key?: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: body ? JSON.stringify(body) : undefined
    })
  } catch {
    throw new Error('No connection to the server. Check your internet and try again.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw new Error(
      typeof data?.detail === 'string' ? data.detail : 'The server had a problem. Please try again in a moment.'
    )
  }
  return data as T
}

const post = <T,>(path: string, body: unknown) => request<T>('POST', path, body)

export function toHistory(messages: Message[]) {
  // The first pitch always goes along, so the Dragons never forget what the project is
  const kept = messages.length > 80 ? [messages[0], ...messages.slice(-79)] : messages
  return kept.map((m) => ({
    role: m.role,
    speaker: m.role === 'founder' ? 'Founder' : dragonById(m.dragonId).name,
    content: [m.content, m.question].filter(Boolean).join('\n')
  }))
}

export function sendPitch(session: Session, text: string, dragonId: string | null, final: boolean, hinglish: boolean) {
  return post<TurnResponse>('/api/pitch', {
    text,
    dragon_id: dragonId,
    final,
    hinglish,
    session_id: session.sessionId,
    history: toHistory(session.messages),
    memory: session.memory,
    open_tasks: openSteps(session).map((s) => s.task).slice(0, 10)
  })
}

/** The buttons beside the numbers. They do the same as saying it. */
export const changeNumbers = (session: Pick<Session, 'memory' | 'ledger'> & { sessionId: string }, change: NumbersAction) =>
  post<NumbersResponse>('/api/numbers', {
    ...change,
    revision: session.ledger?.revision ?? 0,
    session_id: session.sessionId,
    memory: session.memory
  })

export const askKit = (session: Session) =>
  post<Kit>('/api/kit', { history: toHistory(session.messages), project: session.project })

export function askExplain(input: {
  text: string
  context: string
  mode: ExplainMode
  question?: string
  hinglish: boolean
  project: Project
  messages: Message[]
}) {
  const { messages, ...rest } = input
  return post<Explanation>('/api/explain', {
    ...rest,
    context: rest.context.slice(0, 3000),
    history: toHistory(messages)
  })
}
