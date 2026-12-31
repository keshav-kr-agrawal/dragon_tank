import React from 'react'
import { useCurrentFrame } from 'remotion'
import { move, through } from '../animations'
import { color, ease, font } from '../theme'

export interface Plan {
  /** Frame this plan takes over */
  at: number
  left: number // what is left from one order
  breakEven: number
  tint: string
}

const W = 900
const H = 560
const MAX_X = 3500
const Y = [-20000, 20000]
const x = (orders: number) => (orders / MAX_X) * W
const y = (rupees: number) => H - ((rupees - Y[0]) / (Y[1] - Y[0])) * H
export const rupees = (n: number) => `${n < 0 ? '−' : '+'}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`

/** One line: what a month brings after fixed costs. Every plan is the app's own result, only the line between them is drawn here. */
export const AnimatedLineChart: React.FC<{ plans: Plan[]; fixed: number; orders: number; start: number }> = ({ plans, fixed, orders, start }) => {
  const frame = useCurrentFrame()
  const shift = 34
  const keys = (pick: (p: Plan) => number) => plans.flatMap((p, i): [number, number][] => (i ? [[p.at, pick(plans[i - 1])], [p.at + shift, pick(p)]] : [[p.at, pick(p)]]))
  const left = through(frame, keys((p) => p.left), ease.inOut)
  // The crossing follows from the line; the number on it settles on the app's own figure
  const crossing = fixed / left
  const settled = plans.findLast((p, i) => frame >= p.at + (i ? shift : 0))!
  const target = plans.findLast((p) => frame >= p.at)!
  const steady = settled === target
  const draw = move(frame, start, start + 40, 0, 1, ease.inOut)
  const show = move(frame, start + 26, start + 44, 0, 1)
  const profit = left * orders - fixed
  const tint = target.tint
  const reach = Math.min(MAX_X, (Y[1] + fixed) / left) * draw
  // Steps to the left when the founder's own month stands close by
  const aside = -70 * (1 - Math.min(1, Math.max(0, (crossing - orders - 200) / 600)))
  const text = { fontFamily: font.body, fontSize: 25, fill: color.dim }
  return (
    <svg width={W + 40} height={H + 60} viewBox={`-4 -10 ${W + 40} ${H + 60}`} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="gain" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color.gain} stopOpacity="0.34" /><stop offset="1" stopColor={color.gain} stopOpacity="0.02" /></linearGradient>
        <linearGradient id="loss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color.loss} stopOpacity="0.04" /><stop offset="1" stopColor={color.loss} stopOpacity="0.4" /></linearGradient>
      </defs>
      <path d={`M0 ${y(0)} L0 ${y(-fixed)} L${x(Math.min(crossing, reach))} ${y(Math.min(crossing, reach) * left - fixed)} L${x(Math.min(crossing, reach))} ${y(0)} Z`} fill="url(#loss)" />
      {reach > crossing && <path d={`M${x(crossing)} ${y(0)} L${x(reach)} ${y(reach * left - fixed)} L${x(reach)} ${y(0)} Z`} fill="url(#gain)" />}
      <line x1={0} x2={W * draw} y1={y(0)} y2={y(0)} stroke={color.paper} strokeOpacity={0.45} strokeWidth={2} />
      <text x={W} y={y(0) + 38} textAnchor="end" {...text} opacity={show}>Orders a month</text>
      <text x={0} y={y(-fixed) + 42} {...text} opacity={show}>−₹18,000 fixed costs</text>
      {/* The plan the app holds, left behind as a dashed line once it is tested */}
      {plans[1] && frame > plans[1].at && (
        <line x1={0} y1={y(-fixed)} x2={x((Y[1] + fixed) / plans[0].left)} y2={y(Y[1])} stroke={color.paper} strokeWidth={3} strokeDasharray="4 12" strokeLinecap="round" opacity={0.4 * move(frame, plans[1].at, plans[1].at + 20, 0, 1)} />
      )}
      <line x1={0} y1={y(-fixed)} x2={x(reach)} y2={y(reach * left - fixed)} stroke={tint} strokeWidth={7} strokeLinecap="round" />
      {/* The founder's own month */}
      <g opacity={show}>
        <line x1={x(orders)} x2={x(orders)} y1={y(0)} y2={y(profit)} stroke={profit < 0 ? color.loss : color.gain} strokeWidth={4} />
        <circle cx={x(orders)} cy={y(profit)} r={11} fill={profit < 0 ? color.loss : color.gain} stroke={color.obsidian} strokeWidth={4} />
        <text x={x(orders) + 26} y={y(profit) + (profit < 0 ? 46 : 8)} style={{ fontFamily: font.display, fontSize: 48, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }} fill={profit < 0 ? color.loss : color.gain}>{rupees(Math.round(profit / 100) * 100)}</text>
        <text x={x(orders) + 26} y={y(profit) + (profit < 0 ? 78 : 40)} {...text}>at 1,400 orders</text>
      </g>
      {/* Break-even */}
      <g opacity={show} transform={`translate(${x(Math.min(crossing, MAX_X))} ${y(0)})`}>
        <circle r={12} fill={color.obsidian} stroke={tint} strokeWidth={6} />
        <g transform={`translate(${aside} -30)`} textAnchor="middle">
          <text style={{ fontFamily: font.display, fontSize: 60, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }} fill={color.paper}>{(steady ? settled.breakEven : Math.ceil(crossing / 5) * 5).toLocaleString('en-IN')}</text>
          <text y={-58} {...text}>Break-even</text>
        </g>
      </g>
    </svg>
  )
}
