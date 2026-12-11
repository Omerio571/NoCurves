import { useEffect, useRef, useState } from 'react'
import { tutorAudio } from './config/audio.ts'
import { playTutorSyllable } from './tutorSound.ts'
import { useTutorSpeech } from './useTutorSpeech.ts'

const portrait = [
  '000001111100000',
  '000112222211000',
  '001222222222100',
  '001222222222100',
  '011223333322110',
  '012233333332210',
  '012344334432210',
  '001343334331000',
  '001333553331000',
  '000133333310000',
  '000013333100000',
  '000116661100000',
  '001667777661000',
  '011667767661100',
  '016667777666100',
  '016666666666100',
]
const palette = [
  'transparent',
  '#242a25',
  '#e7e5ca',
  '#d49e70',
  '#32362d',
  '#794934',
  '#657753',
  '#f6cb4e',
]
export function Tutor({
  dialogue,
  muted,
  volume,
  onMute,
  onVolume,
  audioReady,
  voiceEnabled,
  onVoiceToggle,
  playbackPaused = false,
  speed = 1,
}: {
  dialogue: string
  muted: boolean
  volume: number
  onMute: () => void
  onVolume: (volume: number) => void
  audioReady: boolean
  voiceEnabled: boolean
  onVoiceToggle: () => void
  playbackPaused?: boolean
  speed?: number
}) {
  const [length, setLength] = useState(0)
  const [paused, setPaused] = useState(false)
  const [replay, setReplay] = useState(0)
  const [mouthOpen, setMouthOpen] = useState(false)
  const [reducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const canvas = useRef<HTMLCanvasElement>(null)
  const spoken = useRef(false)
  const revealed = useRef(false)
  const speech = useTutorSpeech({
    dialogue,
    enabled: voiceEnabled && !muted,
    ready: audioReady,
    paused: paused || playbackPaused,
    volume,
    speed,
    replay,
  })
  const typing = !paused && !playbackPaused && length < dialogue.length && !speech.useVoice
  const showTranscript = reducedMotion || (voiceEnabled && speech.available)
  const talking = typing || speech.speaking
  useEffect(() => {
    if (!talking || reducedMotion) {
      setMouthOpen(false)
      return
    }
    setMouthOpen(true)
    const timer = window.setInterval(() => setMouthOpen((open) => !open), tutorAudio.mouthFrameMs)
    return () => window.clearInterval(timer)
  }, [talking, reducedMotion])
  useEffect(() => {
    spoken.current = false
    revealed.current = false
    setLength(0)
    setPaused(false)
  }, [dialogue])
  useEffect(() => {
    if (audioReady && !spoken.current && !revealed.current) setLength(0)
  }, [audioReady])
  useEffect(() => {
    if (!typing) return
    const timer = window.setTimeout(() => {
      if (
        !muted &&
        audioReady &&
        length % tutorAudio.charactersPerNote === 0 &&
        /[\p{L}\d]/u.test(dialogue[length])
      ) {
        spoken.current = true
        playTutorSyllable(Math.floor(length / tutorAudio.charactersPerNote))
      }
      setLength(length + 1)
    }, tutorAudio.characterDelay / speed)
    return () => window.clearTimeout(timer)
  }, [dialogue, length, typing, muted, speed, audioReady])
  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, 15, 16)
    portrait.forEach((row, y) =>
      [...row].forEach((cell, x) => {
        context.fillStyle = palette[Number(cell)]
        context.fillRect(x, y, 1, 1)
      }),
    )
    context.fillStyle = palette[4]
    context.fillRect(6, 9, 3, 1)
    if (mouthOpen) context.fillRect(6, 10, 3, 1)
  }, [mouthOpen])
  return (
    <div className="tutor-content">
      <div
        className="portrait"
        data-speaking={speech.speaking || undefined}
        data-mouth-open={mouthOpen || undefined}
      >
        <canvas
          ref={canvas}
          width="15"
          height="16"
          aria-label="Pixel portrait of Professor Lambda"
        />
      </div>
      <div className="tutor-copy">
        <div className="tutor-name">
          Professor Lambda <span>YOUR TUTOR</span>
        </div>
        <p aria-hidden="true">
          {showTranscript ? dialogue : dialogue.slice(0, length)}
          {!showTranscript && typing && <b className="caret">▍</b>}
        </p>
        <p className="sr-only">{dialogue}</p>
        <div className="tutor-controls">
          <button
            onClick={() => setPaused(!paused)}
            disabled={!dialogue || (!speech.useVoice && length >= dialogue.length)}
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            onClick={() => {
              revealed.current = true
              setLength(dialogue.length)
            }}
            disabled={showTranscript || length >= dialogue.length}
          >
            Show text
          </button>
          <button
            onClick={() => {
              setLength(0)
              setPaused(false)
              setReplay((count) => count + 1)
            }}
          >
            Replay
          </button>
          <button
            aria-pressed={voiceEnabled}
            disabled={!speech.available}
            title={
              speech.available ? 'Read the dialogue aloud' : 'No local English voice available'
            }
            onClick={onVoiceToggle}
          >
            Voice {voiceEnabled && speech.available ? 'on' : 'off'}
          </button>
          <button
            aria-pressed={!muted}
            onClick={() => {
              if (muted) {
                setLength(0)
                setPaused(false)
              }
              onMute()
            }}
          >
            Sound {muted ? 'off' : 'on'}
          </button>
          <label>
            Volume{' '}
            <input
              aria-label="Tutor volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(event) => {
                const next = Number(event.target.value)
                onVolume(next)
              }}
            />
          </label>
        </div>
      </div>
    </div>
  )
}
