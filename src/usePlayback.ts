import { useEffect, useRef, useState } from 'react'
import { useAnimationClock } from './animationClock.ts'
import { animation } from './config/animation.ts'

export type PlaybackBookmark = {
  cursor: number | null
  paused: boolean
  speed: number
  manual: boolean
  elapsed?: number
}

export function usePlayback(
  length: number,
  initialCursor: number | null = null,
  duration?: (index: number) => number,
  initial?: PlaybackBookmark,
  suspended = false,
) {
  const [cursor, setCursor] = useState<number | null>(initial?.cursor ?? initialCursor)
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(initial?.paused ?? false)
  const [speed, setSpeed] = useState(initial?.speed ?? 1)
  const [manual, setManual] = useState(initial?.manual ?? false)
  const elapsed = useRef(initial?.elapsed ?? 0)
  const last = Math.max(0, length - 1)
  const index = Math.min(cursor ?? last, last)

  useEffect(() => {
    if (length === 0) setPlaying(false)
  }, [length])

  useAnimationClock(playing && length > 0 && !suspended, speed, (delta) => {
    elapsed.current += delta
    if (elapsed.current < (duration?.(index) ?? animation.stepInterval)) return true
    elapsed.current = 0
    if (index === last) {
      setPlaying(false)
      setCursor(null)
      return false
    }
    setCursor(index + 1)
    return true
  })

  function seek(next: number | null) {
    elapsed.current = 0
    setPaused(false)
    setPlaying(false)
    setCursor(next)
  }
  function togglePlay() {
    if (playing) {
      setPlaying(false)
      setPaused(true)
      return
    }
    if (!paused && index === last) seek(0)
    setPaused(false)
    setPlaying(true)
  }
  function toggleManual() {
    seek(manual ? null : 0)
    setManual(!manual)
  }
  function reset() {
    seek(null)
    setManual(false)
  }

  function bookmark(): PlaybackBookmark {
    return { cursor, paused: paused || playing, speed, manual, elapsed: elapsed.current }
  }

  function restore(saved?: PlaybackBookmark) {
    setCursor(saved?.cursor ?? null)
    setPaused(saved?.paused ?? false)
    setPlaying(false)
    setSpeed(saved?.speed ?? 1)
    setManual(saved?.manual ?? false)
    elapsed.current = saved?.elapsed ?? 0
  }

  return {
    index,
    playing,
    paused,
    inspecting: cursor !== null || playing || paused,
    speed,
    setSpeed,
    manual,
    seek,
    togglePlay,
    toggleManual,
    reset,
    cursor,
    bookmark,
    restore,
  }
}

export type Playback = ReturnType<typeof usePlayback>
