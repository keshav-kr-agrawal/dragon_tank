import type { Evidence, PillarId } from '../pitch/types'
import type { Assessment } from '../pitch/types'
import type { ClassReportData, Team, TeamReport } from './data'

type Area = [score: number | null, evidence: Evidence, why: string]

const team = (
  id: string, name: string, project: string, first: number, score: number, attempts: number, verdict: string,
  summary: string, risk: string, test: [string, string], areas: Record<PillarId, Area>
): { team: Team; report: TeamReport } => ({
  team: {
    id, team: name, first_score: first, score, attempts, updated_at: '',
    summary: {
      project, verdict, risk,
      pillars: Object.fromEntries(Object.entries(areas).map(([k, [s, evidence]]) => [k, { score: s, evidence }])) as Team['summary']['pillars']
    }
  },
  report: {
    project: { name: project }, summary, votes: [], red_flags: [risk], said: '', strongest_point: '',
    next_steps: [{ task: test[0], done_when: test[1], how: '', effort: '' }],
    assessment: {
      score, verdict, judged: 4, limit: '', numbers: [],
      pillars: Object.fromEntries(
        Object.entries(areas).map(([k, [s, evidence, why]]) => [k, { score: s, evidence, why, proof: '', raise_it: '' }])
      ) as Assessment['pillars']
    }
  }
})

/** Invented teams, shown on the page for colleges and labelled as a sample there */
const SAMPLES = [
  team('1', 'Night Owls', 'Late-night hostel snacks', 41, 63, 3, 'Promising, now prove it',
    'A small working business. Students pay, but more than half order only once.', 'No written hostel permission or food licence.',
    ['Call 30 students who ordered only once', 'If 15 give the same reason, fix that first.'],
    { need: [7, 'proven', '210 students ordered in a month.'], money: [6, 'tested', 'Each order leaves ₹42 before rider wages.'], feasibility: [7, 'tested', 'Already runs in 6 hostels.'], scale: [5, 'early_proof', 'One more campus has asked for it.'] }),
  team('2', 'LabLoop', 'Shared lab equipment booking', 28, 44, 2, 'Needs real validation',
    'Two departments use it. Nobody has been asked to pay.', 'The college may expect it to be free.',
    ['Ask three department heads for a paid trial', 'One yes with a budget means continue.'],
    { need: [6, 'early_proof', '14 of 20 lab assistants described clashes every week.'], money: [2, 'claimed', 'No price has been tried.'], feasibility: [6, 'early_proof', 'The booking page works for two labs.'], scale: [4, 'claimed', 'Other colleges have not been asked.'] }),
  team('3', 'NoteNinja', 'AI notes for exams', 30, 30, 1, 'Needs real validation',
    'Many sign-ups and no income. Free tools do most of this.', 'Server cost grows with every free user.',
    ['Charge 20 classmates ₹49 before the next exam', 'Fewer than 5 payments means change the offer.'],
    { need: [5, 'early_proof', '850 students signed up, use after a week is unknown.'], money: [1, 'claimed', 'It is free, with a plan to charge later.'], feasibility: [4, 'claimed', 'Cost for each user has not been measured.'], scale: [2, 'claimed', 'Easy to copy.'] }),
  team('4', 'CampusConnect', 'Hackathon social network', 11, 11, 1, 'Not proven yet',
    'An idea with 20 roommates as users. The need is not shown.', 'Students already use WhatsApp groups for this.',
    ['Interview 15 students outside your hostel', 'If fewer than 8 name this problem on their own, drop it.'],
    { need: [2, 'claimed', 'Only friends have signed up.'], money: [null, 'not_discussed', ''], feasibility: [3, 'claimed', 'A hackathon demo exists.'], scale: [null, 'not_discussed', ''] })
]

export const SAMPLE_CLASS: ClassReportData = { code: '', name: 'Sample class', organiser: '', team_limit: 40, teams: SAMPLES.map((s) => s.team) }
export const sampleReport = async (team: Team) => SAMPLES.find((s) => s.team.id === team.id)!.report
