import recorded from './demo-session.json'

/** What the running product really answered in the recorded session. Every score and quote in the film is read from here. */
interface Turn {
  speaker_id: string
  reply: string
  question: string
  assessment: { score: number; verdict: string; limit: string; pillars: Record<string, { score: number | null; evidence: string }> }
  votes: { dragon_id: string; decision: string; reason: string; condition?: string }[]
  plan: { next_steps: { task: string; how: string; done_when: string; effort: string }[] } | null
}
const turns = recorded as unknown as Turn[]
export const [first, second] = turns
export const last = turns[turns.length - 1]
