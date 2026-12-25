'use client'

import React, { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import HomePage from '../components/HomePage'
import PitchBoardroom from '../components/PitchBoardroom'

export default function DragonTankApp() {
  const [view, setView] = useState<'home' | 'pitch'>('home')
  const [draft, setDraft] = useState<string | undefined>(undefined)

  // The address decides the screen, so the browser's back button works too
  useEffect(() => {
    const readAddress = () =>
      setView(new URLSearchParams(window.location.search).get('view') === 'pitch' ? 'pitch' : 'home')
    readAddress()
    window.addEventListener('popstate', readAddress)
    return () => window.removeEventListener('popstate', readAddress)
  }, [])

  const handleEnterPitch = (pitchDraft?: string) => {
    setDraft(pitchDraft)
    setView('pitch')
    window.history.pushState({}, '', '?view=pitch')
    window.scrollTo(0, 0)
  }

  const handleBackToHome = () => {
    setView('home')
    window.history.pushState({}, '', window.location.pathname)
    window.scrollTo(0, 0)
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-amber-100 selection:text-amber-900">
      <AnimatePresence mode="wait">
        {view === 'home' && (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <HomePage onEnterPitch={handleEnterPitch} />
          </motion.div>
        )}

        {view === 'pitch' && (
          <motion.div
            key="pitch"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <PitchBoardroom
              onBackToHome={handleBackToHome}
              draft={draft}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
