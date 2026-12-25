export type PillarId = 'need' | 'money' | 'feasibility' | 'scale'
export type Evidence = 'not_discussed' | 'claimed' | 'early_proof' | 'tested' | 'proven'
export type Decision = 'in' | 'in_if' | 'out'
export type ExplainMode = 'meaning' | 'formula' | 'apply' | 'question'

export interface Pillar {
  score: number | null
  evidence: Evidence
  proof: string
  why: string
  raise_it: string
}

export interface NumberCheck {
  label: string
  value: string
  working: string
  reading: string
  tone: 'good' | 'warn' | 'bad'
}

export interface Assessment {
  score: number
  verdict: string
  judged: number
  limit: string
  pillars: Record<PillarId, Pillar>
  numbers: NumberCheck[]
}

export interface NextStep {
  task: string
  how: string
  done_when: string
  effort: string
}

export interface Plan {
  question: string
  answer_tips: string[]
  strongest_point: string
  red_flags: string[]
  next_steps: NextStep[]
  alternatives: { name: string; why: string }[]
}

export interface Vote {
  dragon_id: string
  decision: Decision
  reason: string
  condition: string
}

export type Project = Record<string, string | number>

export interface TurnResponse {
  session_id: string
  speaker_id: string
  reply: string
  question: string
  key_terms: string[]
  project: Project
  assessment: Assessment
  plan: Plan
  votes: Vote[]
  /** Signed copy of a final verdict, for submitting to a class. Null when classes are off. */
  receipt: Receipt | null
  /** Signed scores and facts. The server trusts only this, so it goes back with every message. */
  memory: Receipt
}

export interface Receipt {
  payload: string
  signature: string
}

export interface Message {
  id: string
  role: 'founder' | 'dragon'
  dragonId?: string
  content: string
  question?: string
  terms?: string[]
  votes?: Vote[]
  score?: number
  verdict?: string
  /** How this answer moved the score */
  change?: { from: number | null; to: number; moved: { label: string; by: number }[] }
}

export interface Explanation {
  title: string
  meaning: string
  formula: string
  formula_parts: { name: string; meaning: string }[]
  example: string
  for_you: string
  do_next: string
  watch_out: string
  source: 'ai' | 'glossary'
}

export interface Note {
  id: string
  /** The words the student selected, or their own question */
  text: string
  context: string
  mode: ExplainMode
  hinglish: boolean
  status: 'loading' | 'done' | 'error'
  answer?: Explanation
  error?: string
  followUps: Note[]
}

export interface Kit {
  script: { part: string; text: string }[]
  slides: { title: string; points: string[]; show: string }[]
  hard_questions: { question: string; prepare: string }[]
  /** Numbers in the text that the student never gave */
  check_numbers: string[]
}

export interface Session {
  id: string
  updatedAt: number
  sessionId?: string
  messages: Message[]
  project: Project
  assessment: Assessment | null
  plan: Plan | null
  notes: Note[]
  /** Real-world tests the student ran and reported */
  tests: { task: string; result: string }[]
  /** Score after every turn */
  scores: number[]
  /** The pitch to present, and how many turns the Dragons had heard when it was written */
  kit?: Kit
  kitTurn?: number
  receipt?: Receipt | null
  memory?: Receipt
  /** Where the verdict was submitted, and which one */
  submission?: { code: string; className: string; team: string; signature: string }
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export const emptySession = (): Session => ({
  id: newId(),
  updatedAt: 0,
  messages: [],
  project: {},
  assessment: null,
  plan: null,
  notes: [],
  tests: [],
  scores: []
})

export const PILLARS: { id: PillarId; label: string; question: string }[] = [
  { id: 'need', label: 'Real need', question: 'Does a specific group have this problem often enough to act on it?' },
  { id: 'money', label: 'Money', question: 'Does someone pay more than it costs you?' },
  { id: 'feasibility', label: 'Can you build it', question: 'Can your team build, run and legally sell it?' },
  { id: 'scale', label: 'Can it grow', question: 'Can it reach more customers, and is it hard to copy?' }
]

export const EVIDENCE_LABEL: Record<Evidence, string> = {
  not_discussed: 'Not discussed yet',
  claimed: 'Only your word so far',
  early_proof: 'Early proof',
  tested: 'Tested for real',
  proven: 'Proven with paying customers'
}

export const DECISION_LABEL: Record<Decision, string> = {
  in: 'In',
  in_if: 'In, on one condition',
  out: 'Out'
}

/** Tests still to do: the plan, without what the student has already reported */
export const openSteps = ({ plan, tests }: Pick<Session, 'plan' | 'tests'>) =>
  (plan?.next_steps ?? []).filter((s) => !tests.some((t) => t.task === s.task))
