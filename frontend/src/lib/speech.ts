// Voice in the browser, until Bhashini is wired in: the platform's own speech-to-text and text-to-speech.
// Chrome (Android and desktop) and Edge hear hi-IN; Awadhi and Bhojpuri come through as Devanagari Hindi words, and
// the backend's parser picks the dialect from them. Both features hide themselves where the browser lacks them.
import { useEffect, useRef, useState } from 'react'

interface Recognition {
  lang: string; interimResults: boolean; continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void; stop(): void
}
type RecognitionCtor = new () => Recognition
const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition

/** Dictation into a text field: onText gets what was typed before (prefix) plus everything heard so far. */
export function useDictation(onText: (t: string) => void) {
  const [state, setState] = useState<'idle' | 'listening' | 'denied' | 'failed'>('idle')
  const rec = useRef<Recognition | null>(null)
  useEffect(() => () => rec.current?.stop(), [])

  const toggle = (prefix = '') => {
    if (rec.current) return rec.current.stop()
    if (!Ctor) return
    const r = new Ctor()
    r.lang = 'hi-IN'
    r.interimResults = true
    r.continuous = false              // stops at the farmer's pause; tap again to add more
    r.onresult = (e) => onText(`${prefix && `${prefix} `}${Array.from(e.results, (x) => x[0].transcript).join('')}`)
    r.onerror = (e) => setState(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied'
      : e.error === 'no-speech' || e.error === 'aborted' ? 'idle' : 'failed')
    r.onend = () => { rec.current = null; setState((s) => (s === 'listening' ? 'idle' : s)) }
    rec.current = r
    setState('listening')
    r.start()
  }
  return { supported: !!Ctor, state, toggle }
}

const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis

/** Read text aloud in a Hindi (or English) voice. available is false when the device has no such voice. */
export function useSpeaker(lang: 'hi' | 'en') {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    if (!synth) return
    const pick = () => {
      const all = synth.getVoices()
      setVoice(all.find((v) => v.lang.replace('_', '-').startsWith(`${lang}-IN`))
        ?? all.find((v) => v.lang.startsWith(lang)) ?? null)
    }
    pick()                                         // Chrome fills the list late, after voiceschanged
    synth.addEventListener('voiceschanged', pick)
    return () => { synth.removeEventListener('voiceschanged', pick); synth.cancel(); setSpeaking(false) }
  }, [lang])

  const toggle = (text: string) => {
    if (!synth || !voice) return
    if (speaking) { synth.cancel(); return setSpeaking(false) }
    // one utterance a sentence: Chrome cuts long utterances off after about 15 seconds
    const parts = text.split(/(?<=[।.?!])\s+/).filter(Boolean)
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p)
      u.voice = voice
      u.lang = voice.lang
      u.rate = 0.95
      if (i === parts.length - 1) u.onend = () => setSpeaking(false)
      u.onerror = () => setSpeaking(false)
      synth.speak(u)
    })
    setSpeaking(true)
  }
  return { available: !!voice, speaking, toggle }
}
