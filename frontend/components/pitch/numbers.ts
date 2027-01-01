import type { Change, Field, Project, Results } from './types'

export const FIELDS: { id: Field; label: string; hint: string; unit: 'money' | 'count' }[] = [
  { id: 'price', label: 'Price', hint: 'What a customer pays for one order', unit: 'money' },
  { id: 'ingredients', label: 'Ingredients', hint: 'Materials for one order', unit: 'money' },
  { id: 'delivery', label: 'Delivery', hint: 'Bringing one order to the customer', unit: 'money' },
  { id: 'other', label: 'Other costs', hint: 'Packaging, payment fees, commission. For one order', unit: 'money' },
  { id: 'volume', label: 'Orders', hint: 'In a month', unit: 'count' },
  { id: 'fixed', label: 'Fixed costs', hint: 'Rent, salaries, software. In a month, even with no orders', unit: 'money' }
]
export const LABEL = Object.fromEntries(FIELDS.map((f) => [f.id, f.label])) as Record<Field, string>

export const count = (n: number) => n.toLocaleString('en-IN')

/** Paise as rupees, with a real minus sign: −₹5 */
export function rupees(paise: number | null) {
  if (paise === null) return '–'
  const whole = paise % 100 === 0
  const amount = (Math.abs(paise) / 100).toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })
  return `${paise < 0 ? '−' : ''}₹${amount}`
}

export const showValue = (field: Field, value: number | null) =>
  value === null ? '–' : field === 'volume' ? count(value) : rupees(value)

export const showMargin = (r: Results) => (r.margin === null ? '–' : `${r.margin.replace('-', '−')}%`)

export function showBreakEven(r: Results) {
  if (r.break_even !== null) return `${count(r.break_even)} orders`
  return r.break_even_note === 'never' ? 'Never' : '–'
}

export const showChange = (c: Change) =>
  c.from === null ? `${LABEL[c.field]} ${showValue(c.field, c.to)}` : `${LABEL[c.field]} ${showValue(c.field, c.from)} → ${showValue(c.field, c.to)}`

/** Most students know the total cost of one sale, not its parts. In paise, like everything here. */
export function fromTotalCost({ price_inr: price, unit_cost_inr: cost }: Project) {
  if (typeof price !== 'number' || typeof cost !== 'number' || price <= 0) return null
  return {
    price: Math.round(price * 100), cost: Math.round(cost * 100), left: Math.round((price - cost) * 100),
    margin: `${Math.round(((price - cost) / price) * 100)}%`.replace('-', '−')
  }
}

/** Colour never stands alone: the sign and the words say the same */
export const toneOf = (amount: number | null) => (amount === null ? 'text-ink' : amount < 0 ? 'text-[#A3211A]' : amount > 0 ? 'text-[#0B6B32]' : 'text-ink')
