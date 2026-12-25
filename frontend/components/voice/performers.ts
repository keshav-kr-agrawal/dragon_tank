/**
 * Mira's screen actions. Each one rings what it is about before anything changes, does one thing and reports one result.
 *
 * An action names a revision of the numbers, never the numbers themselves. The page takes them from our server and
 * refuses an action whose revision is no longer the newest, so an old message can never bring back old numbers.
 */
import type { MoveContext, Performer } from '@voqalize/stage'
import type { NotebookTab } from '../pitch/Notebook'
import type { scene } from './scene.gen'

export interface Screen {
  /** Waits until the page has this revision. False if the call is over or the numbers have moved on. */
  has: (revision: number) => Promise<boolean>
  /** Draws the numbers that are being held back until the ring is up */
  reveal: () => void
  open: (tab: NotebookTab) => void
}

type Performers = Parameters<(typeof scene)['registerAll']>[1]

/** The one a person can see. The numbers are in the notebook, and on phones also in the strip above the conversation. */
export function find(name: string, root: ParentNode = document): HTMLElement | null {
  const seen = [...root.querySelectorAll<HTMLElement>('[data-stage-thing]')].filter((el) => {
    if (el.dataset.stageThing !== name) return false
    const box = el.getBoundingClientRect()
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden'
  })
  return seen.find((el) => el.closest('aside')) ?? seen[0] ?? null
}

async function appears(name: string, ms = 1500) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 40))) {
    const el = find(name)
    if (el) return el
  }
  return find(name)
}

async function ring(name: string, c: MoveContext) {
  const el = find(name)
  if (!el) return false
  el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' })
  await c.ring(el, el.dataset.stageLabel ?? name)
  return true
}

export function performers(screen: Screen): Performers {
  const newest = async (revision: number, c: MoveContext) => {
    if (!(await screen.has(revision))) c.refuse('revision', 'the numbers have changed since then')
  }
  /** Rings the number. If it is not on the screen, rings the tab first and then opens it. */
  const show = async (name: string, c: MoveContext) => {
    if (await ring(name, c)) return
    // On a phone the first numbers bring their own strip, so there is no tab to open
    if (!(await ring('Numbers tab', c)) && !(await ring('Mira', c))) c.refuse('target', 'the numbers are not on this screen')
    screen.open('numbers')
    screen.reveal()
    if (!(await appears(name)) || !(await ring(name, c))) c.refuse('target', `there is no ${name.toLowerCase()} on the screen`)
  }

  const performer: { [K in keyof Performers]: Performers[K] } = {
    'core.show': async ({ target }, c) => {
      if (target === 'Offer') {
        if (!find('Offer')) await ring('Mira', c)
        screen.reveal()
        if (!(await appears('Offer')) || !(await ring('Offer', c))) c.refuse('target', 'there is no offer on the screen')
        return 'the practice offer is on the screen'
      }
      await show(target, c)
      screen.reveal()
      return `${target} is on the screen`
    },
    'tank.compare': async ({ revision, changed }, c) => {
      await newest(revision, c)
      await show(changed || 'Contribution', c)
      screen.reveal()
      c.done(changed ? `${changed} changed on the screen` : 'the numbers changed on the screen')
      await c.beat(500)
      await ring('Contribution', c)
      return null
    },
    'tank.shock': async ({ revision }, c) => {
      await newest(revision, c)
      await show('Contribution', c)
      screen.reveal()
      if (!(await appears('What-if'))) c.refuse('revision', 'the what-if did not open')
      c.done('the what-if is open beside the saved plan')
      await c.beat(500)
      await ring('What-if', c)
      return null
    },
    'tank.undo': async ({ revision, how }, c) => {
      await newest(revision, c)
      await show(find('What-if') ? 'What-if' : 'Contribution', c)
      screen.reveal()
      return how === 'close' ? 'the what-if is closed' : 'the last change is undone'
    },
    'tank.report': async ({ revision }, c) => {
      await newest(revision, c)
      if (!(await ring('Score tab', c))) c.refuse('revision', 'the report is not on this screen')
      screen.reveal()
      screen.open('score')
      if (!(await appears('Report'))) c.refuse('revision', 'there is no report yet')
      return 'the report is open'
    }
  }
  return performer
}
export type { Performer }
