import { ALL_DRAGON_PROFILES } from '../dragonDialogues'

/** What each Dragon tests, and the question behind it, in words a first-year student understands */
export const DRAGON_FOCUS: Record<string, { tests: string; asks: string }> = {
  roaster: { tests: 'Profit', asks: 'After every cost, what is left for you?' },
  marketing: { tests: 'Customers', asks: 'Why would anyone switch to this?' },
  tech: { tests: 'Technology', asks: 'What stops someone copying it tomorrow?' },
  operator: { tests: 'Operations', asks: 'Is it legal, safe and possible to run every day?' },
  strategist: { tests: 'Market', asks: 'How many people will really pay for this?' },
  d2c: { tests: 'Repeat sales', asks: 'Do customers come back a second time?' }
}

/** The voice of a call. A fictional investor who is nobody real, and who also reads out the calculator. */
export const MIRA = { id: 'mira', name: 'Mira' }

export const dragonById = (id?: string): { id: string; name: string } =>
  id === MIRA.id ? MIRA : ALL_DRAGON_PROFILES.find((d) => d.id === id) ?? ALL_DRAGON_PROFILES[0]

export const firstName = (id?: string) => dragonById(id).name.split(' ')[0]
