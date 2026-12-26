import { request } from '../pitch/api'
import type { Assessment, Evidence, NextStep, PillarId, Project, Receipt, Vote } from '../pitch/types'

export interface ClassInfo {
  code: string
  name: string
  organiser: string
}

export interface Team {
  id: string
  team: string
  first_score: number
  score: number
  attempts: number
  updated_at: string
  summary: {
    project: string
    verdict: string
    risk: string
    pillars: Record<PillarId, { score: number | null; evidence: Evidence }>
  }
}

/** Loaded when a teacher opens a team, so a class of hundreds still opens at once */
export interface TeamReport {
  project: Project
  assessment: Assessment
  votes: Vote[]
  summary: string
  red_flags: string[]
  next_steps: NextStep[]
  strongest_point: string
  /** What the students themselves wrote */
  said: string
}

export interface ClassReportData extends ClassInfo {
  team_limit: number
  teams: Team[]
}

const at = (code: string) => `/api/classes/${encodeURIComponent(code.trim())}`

export const createClass = (name: string, organiser: string) =>
  request<ClassInfo & { key: string }>('POST', '/api/classes', { name, organiser })
export const showClass = (code: string) => request<ClassInfo>('GET', at(code))
export const classReport = (code: string, key: string) => request<ClassReportData>('GET', `${at(code)}/teams`, undefined, key)
export const teamReport = (code: string, id: string, key: string) => request<TeamReport>('GET', `${at(code)}/teams/${id}`, undefined, key)
export const removeClass = (code: string, key: string) => request('DELETE', at(code), undefined, key)
export const removeTeam = (code: string, id: string, key: string) => request('DELETE', `${at(code)}/teams/${id}`, undefined, key)
export const submitVerdict = (code: string, team: string, receipt: Receipt) =>
  request<ClassInfo & { score: number }>('POST', `${at(code)}/teams`, { team, receipt })
export const withdrawVerdict = (code: string, receipt: Receipt) => request('POST', `${at(code)}/withdraw`, receipt)

// Remembered in this browser only: the class a student joined, and the classes a teacher made
const JOINED = 'dragon-tank-class'
const MINE = 'dragon-tank-my-classes'

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing: it simply is not remembered
  }
}

export const joinedClass = () => read<ClassInfo | null>(JOINED, null)
export const joinClass = (info: ClassInfo) => write(JOINED, info)

export type MyClass = ClassInfo & { key: string }
export const myClasses = () => read<MyClass[]>(MINE, [])
export const rememberClass = (c: MyClass) => write(MINE, [c, ...myClasses().filter((x) => x.code !== c.code)])
export const forgetClass = (code: string) => write(MINE, myClasses().filter((c) => c.code !== code))
