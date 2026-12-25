import { useCallback, useEffect, useRef, useState } from 'react'

/** Voice typing. Adds what is spoken after whatever is already in the box. */
export function useSpeech(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    const w = window as any
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition))
    return () => {
      const active = recognitionRef.current
      recognitionRef.current = null
      active?.abort()
    }
  }, [])

  const stop = useCallback(() => {
    const active = recognitionRef.current
    recognitionRef.current = null
    active?.stop()
    setListening(false)
  }, [])

  const start = useCallback(
    (existing: string) => {
      const w = window as any
      const recognition = new (w.SpeechRecognition || w.webkitSpeechRecognition)()
      const before = existing.trim() ? `${existing.trim()} ` : ''
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = 'en-IN'
      recognition.onresult = (event: any) => {
        if (recognitionRef.current !== recognition) return
        let spoken = ''
        for (let i = 0; i < event.results.length; i++) spoken += event.results[i][0].transcript
        onText(before + spoken.trimStart())
      }
      recognition.onerror = (event: any) => {
        if (recognitionRef.current !== recognition) return
        if (event.error === 'not-allowed') setError('Microphone is blocked. Allow it in your browser, or type instead.')
        else if (event.error !== 'no-speech' && event.error !== 'aborted')
          setError('Voice typing stopped working. Please type instead.')
      }
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return
        recognitionRef.current = null
        setListening(false)
      }
      recognitionRef.current = recognition
      setError('')
      setListening(true)
      try {
        recognition.start()
      } catch {
        stop()
      }
    },
    [onText, stop]
  )

  return { supported, listening, error, start, stop }
}
