import { useEffect, useRef, useState } from 'react'
import {
  localTutorVoice,
  ownsTutorSpeech,
  spokenTutorText,
  startTutorSpeech,
  stopTutorSpeech,
} from './tutorSpeech.ts'

export function useTutorSpeech({
  dialogue,
  enabled,
  ready,
  paused,
  volume,
  speed,
  replay,
}: {
  dialogue: string
  enabled: boolean
  ready: boolean
  paused: boolean
  volume: number
  speed: number
  replay: number
}) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>()
  const [failed, setFailed] = useState<string>()
  const [speaking, setSpeaking] = useState(false)
  const run = useRef<{ key: string; utterance: SpeechSynthesisUtterance; complete: boolean }>(
    undefined,
  )
  const key = replay + ':' + dialogue
  const available = Boolean(voice)
  const useVoice = enabled && available && failed !== key

  useEffect(() => {
    const synth = window.speechSynthesis
    if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return
    const findVoice = () => setVoice(localTutorVoice(synth.getVoices(), navigator.language))
    findVoice()
    synth.addEventListener('voiceschanged', findVoice)
    return () => {
      synth.removeEventListener('voiceschanged', findVoice)
      stopTutorSpeech(run.current?.utterance)
    }
  }, [])

  useEffect(() => {
    if (run.current && (run.current.key !== key || !useVoice || !ready || volume === 0)) {
      const old = run.current
      run.current = undefined
      stopTutorSpeech(old.utterance)
      setSpeaking(false)
    }
    if (!useVoice || !ready || volume === 0 || !voice) return
    const current = run.current
    if (current?.complete) return
    if (paused) {
      if (ownsTutorSpeech(current?.utterance)) window.speechSynthesis.pause()
      setSpeaking(false)
      return
    }
    if (current && ownsTutorSpeech(current.utterance)) {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume()
      return
    }
    const text = spokenTutorText(dialogue)
    if (!text) return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.volume = volume
    utterance.rate = Math.min(2, Math.max(0.5, 0.92 * speed))
    run.current = { utterance, key, complete: false }
    utterance.onstart = utterance.onresume = () => {
      if (run.current?.utterance === utterance) setSpeaking(true)
    }
    utterance.onpause = () => {
      if (run.current?.utterance === utterance) setSpeaking(false)
    }
    utterance.onend = () => {
      if (run.current?.utterance !== utterance) return
      run.current.complete = true
      setSpeaking(false)
    }
    utterance.onerror = (event) => {
      if (run.current?.utterance !== utterance) return
      setSpeaking(false)
      if (event.error !== 'canceled' && event.error !== 'interrupted') setFailed(key)
    }
    startTutorSpeech(utterance)
  }, [key, useVoice, ready, paused, voice, dialogue, speed, volume])

  return { available, useVoice, speaking }
}
