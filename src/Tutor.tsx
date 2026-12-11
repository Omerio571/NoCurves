import { useEffect, useRef, useState } from 'react'
import { tutorAudio } from './config/audio.ts'
import { playTutorSyllable, setTutorAudioVolume, unlockTutorAudio } from './tutorSound.ts'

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
  playbackPaused = false,
  speed = 1,
}: {
  dialogue: string
  muted: boolean
  volume: number
  onMute: () => void
  onVolume: (volume: number) => void
  playbackPaused?: boolean
  speed?: number
}) {
  const [length, setLength] = useState(dialogue.length)
  const [paused, setPaused] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const soundReady = useRef(false)
  async function unlock(nextVolume: number) {
    soundReady.current = await unlockTutorAudio()
    setTutorAudioVolume(nextVolume)
  }
  useEffect(() => {
    setTutorAudioVolume(muted ? 0 : volume)
    if (muted) return
    const resume = () => {
      void unlock(volume)
    }
    window.addEventListener('pointerdown', resume, { once: true })
    window.addEventListener('keydown', resume, { once: true })
    return () => {
      window.removeEventListener('pointerdown', resume)
      window.removeEventListener('keydown', resume)
      setTutorAudioVolume(0)
    }
  }, [muted, volume])
  const talking = !paused && !playbackPaused && length < dialogue.length
  useEffect(() => {
    setLength(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? dialogue.length : 0)
    setPaused(false)
  }, [dialogue])
  useEffect(() => {
    if (!talking) return
    const timer = window.setTimeout(() => {
      if (
        !muted &&
        soundReady.current &&
        length % tutorAudio.charactersPerNote === 0 &&
        /[\p{L}\d]/u.test(dialogue[length])
      ) {
        playTutorSyllable(Math.floor(length / tutorAudio.charactersPerNote))
      }
      setLength(length + 1)
    }, tutorAudio.characterDelay / speed)
    return () => window.clearTimeout(timer)
  }, [dialogue, length, talking, muted, speed])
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
    if (talking && length % 10 < 5) {
      context.fillStyle = palette[5]
      context.fillRect(6, 9, 3, 1)
    }
  }, [length, talking])
  return (
    <div className="tutor-content">
      <div className="portrait">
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
          {dialogue.slice(0, length)}
          {talking && <b className="caret">▍</b>}
        </p>
        <p className="sr-only">{dialogue}</p>
        <div className="tutor-controls">
          <button onClick={() => setPaused(!paused)} disabled={length >= dialogue.length}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button onClick={() => setLength(dialogue.length)} disabled={length >= dialogue.length}>
            Show text
          </button>
          <button
            onClick={() => {
              if (!muted) void unlock(volume)
              setLength(0)
              setPaused(false)
            }}
          >
            Replay
          </button>
          <button
            aria-pressed={!muted}
            onClick={() => {
              if (muted) {
                void unlock(volume)
                setLength(0)
                setPaused(false)
              } else setTutorAudioVolume(0)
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
                if (!muted) void unlock(next)
                onVolume(next)
              }}
            />
          </label>
        </div>
      </div>
    </div>
  )
}
