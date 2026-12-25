import React from 'react'
import { ALL_DRAGON_PROFILES } from '../dragonDialogues'
import { IconAscend, IconCoins, IconCompass, IconFlame, IconGear, IconSeal } from '../IshaanIcons'

const ICONS: Record<string, typeof IconFlame> = {
  roaster: IconCoins,
  marketing: IconFlame,
  tech: IconGear,
  operator: IconCompass,
  strategist: IconAscend,
  d2c: IconSeal
}

/** What each Dragon tests, in words a first-year student understands */
export const DRAGON_FOCUS: Record<string, string> = {
  roaster: 'Profit and cost',
  marketing: 'Customers and brand',
  tech: 'Technology',
  operator: 'Operations and rules',
  strategist: 'Market and growth',
  d2c: 'Repeat customers'
}

export const dragonById = (id?: string) =>
  ALL_DRAGON_PROFILES.find((d) => d.id === id) ?? ALL_DRAGON_PROFILES[0]

export const firstName = (id?: string) => dragonById(id).name.split(' ')[0]

export function DragonMark({ id, size = 32 }: { id?: string; size?: number }) {
  const dragon = dragonById(id)
  const Icon = ICONS[dragon.id] ?? IconFlame
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full text-white"
      style={{ width: size, height: size, backgroundColor: dragon.accentColor }}
    >
      <Icon size={Math.round(size * 0.55)} />
    </span>
  )
}
