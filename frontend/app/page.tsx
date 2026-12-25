'use client'

import React, { useEffect, useState } from 'react'
import HomePage from '../components/HomePage'
import PitchBoardroom from '../components/PitchBoardroom'

interface Place {
  view: 'home' | 'pitch'
  pitchId?: string
  draft?: string
  /** Changes for every new pitch, so the room starts empty */
  visit: number
}

export default function DragonTankApp() {
  const [place, setPlace] = useState<Place>({ view: 'home', visit: 0 })

  // The address decides the screen, so refresh and the browser's back button work
  useEffect(() => {
    const readAddress = () => {
      const params = new URLSearchParams(window.location.search)
      setPlace((p) => ({
        view: params.get('view') === 'pitch' ? 'pitch' : 'home',
        pitchId: params.get('id') ?? undefined,
        visit: p.visit + 1
      }))
    }
    readAddress()
    window.addEventListener('popstate', readAddress)
    return () => window.removeEventListener('popstate', readAddress)
  }, [])

  const goTo = (address: string, next: Omit<Place, 'visit'>) => {
    window.history.pushState({}, '', address)
    setPlace((p) => ({ ...next, visit: p.visit + 1 }))
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const openPitch = ({ id, draft }: { id?: string; draft?: string } = {}) =>
    goTo(id ? `?view=pitch&id=${id}` : '?view=pitch', { view: 'pitch', pitchId: id, draft })

  return place.view === 'home' ? (
    <HomePage key={place.visit} onEnterPitch={openPitch} />
  ) : (
    <PitchBoardroom
      key={place.visit}
      pitchId={place.pitchId}
      draft={place.draft}
      onNewPitch={() => openPitch()}
      onBackToHome={() => goTo(window.location.pathname, { view: 'home' })}
    />
  )
}
