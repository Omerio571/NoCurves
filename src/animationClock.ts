import { useEffect, useRef } from 'react'

export function useAnimationClock(
  active: boolean,
  speed: number,
  advance: (elapsed: number) => boolean,
) {
  const callback = useRef(advance)
  useEffect(() => {
    callback.current = advance
  }, [advance])
  useEffect(() => {
    if (!active) return
    let frame: number
    let previous = performance.now()
    function tick(now: number) {
      // A backgrounded tab should resume from the frame the student last saw.
      const elapsed = Math.max(0, Math.min(now - previous, 50)) * speed
      previous = now
      if (callback.current(elapsed)) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, speed])
}
