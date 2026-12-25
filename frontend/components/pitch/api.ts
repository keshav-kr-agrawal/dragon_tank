import type { Explanation, ExplainMode, Kit, Message, Project, Session, TurnResponse } from './types'
import { openSteps } from './types'
import { dragonById } from './dragons'

// Empty by default: Next.js forwards /api to the backend (see next.config.js)
const API_BASE = process.env.NEXT_PUBLIC_API_URL || ''

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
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

function toHistory(messages: Message[]) {
  // The first pitch always goes along, so the Dragons never forget what the project is
  const kept = messages.length > 80 ? [messages[0], ...messages.slice(-79)] : messages
  return kept.map((m) => ({
    role: m.role,
    speaker: m.role === 'founder' ? 'Founder' : dragonById(m.dragonId).name,
    content: [m.content, m.question].filter(Boolean).join('\n')
  }))
}

export function sendPitch(session: Session, text: string, dragonId: string | null, final: boolean) {
  return post<TurnResponse>('/api/pitch', {
    text,
    dragon_id: dragonId,
    final,
    session_id: session.sessionId,
    history: toHistory(session.messages),
    project: session.project,
    open_tasks: openSteps(session).map((s) => s.task),
    pillars: session.assessment?.pillars ?? {}
  })
}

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
