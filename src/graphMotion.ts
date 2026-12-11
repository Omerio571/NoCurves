import { useLayoutEffect, useRef, useState } from 'react'
import { animation } from './config/animation.ts'
import { useAnimationClock } from './animationClock.ts'
import { rotateBetween } from './rotationMotion.ts'
import type { Rotation } from './rotationMotion.ts'

export type Plot = {
  name: string
  coords: number[]
  color: string
  id?: string
  scalar?: boolean
  start?: number[]
  enterFrom?: number[]
  rotation?: Rotation
  duration?: number
  delay?: number
  showOffset?: boolean
  reference?: boolean
  fit?: boolean
  role?: 'guide' | 'grid' | 'outline' | 'checkpoint'
}

type Motion = { from: Plot; to: Plot; elapsed: number; duration: number; exiting: boolean }

const origin = (plot: Plot) => plot.coords.map(() => 0)
const equal = (a: number[] = [], b: number[] = []) =>
  a.length === b.length && a.every((value, i) => value === b[i])
const mix = (a: number[], b: number[], t: number) =>
  Array.from(
    { length: Math.max(a.length, b.length) },
    (_, i) => (a[i] ?? 0) * (1 - t) + (b[i] ?? 0) * t,
  )

function frame(motion: Motion): Plot {
  const { from, to } = motion
  const progress = animation.ease(Math.max(0, Math.min(1, motion.elapsed / motion.duration)))
  let coords = mix(from.coords, to.coords, progress)
  if (to.rotation && from.coords.length === to.coords.length && !motion.exiting) {
    coords = rotateBetween(from.coords, to.coords, to.rotation, progress) ?? coords
  }
  if (progress === 1) coords = to.coords
  return { ...to, coords, start: mix(from.start ?? origin(from), to.start ?? origin(to), progress) }
}

function visiblePlots(plots: Plot[], transitions: Map<string, Motion>) {
  return [
    ...plots.flatMap((plot) => {
      const motion = transitions.get(plot.name)
      if (!motion) return [plot]
      return motion.elapsed >= 0 ? [frame(motion)] : []
    }),
    ...[...transitions.values()].filter((motion) => motion.exiting).map(frame),
  ]
}

export function useGraphMotion(
  plots: Plot[],
  options: { immediate: boolean; paused: boolean; speed: number },
) {
  const [visible, setVisible] = useState<Plot[]>([])
  const target = useRef(new Map<string, Plot>())
  const moving = useRef(new Map<string, Motion>())
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useLayoutEffect(() => {
    const previous = target.current
    const next = new Map(plots.map((plot) => [plot.name, plot]))
    const transitions = moving.current
    target.current = next
    if (options.immediate || reduced) {
      transitions.clear()
      setVisible(plots)
      return
    }

    for (const plot of plots) {
      const old = previous.get(plot.name)
      if (old && equal(old.coords, plot.coords) && equal(old.start, plot.start)) {
        const current = transitions.get(plot.name)
        if (current) current.to = plot
        continue
      }
      const motion = transitions.get(plot.name)
      const from = motion
        ? frame(motion)
        : (old ?? {
            ...plot,
            coords: plot.enterFrom ?? plot.start ?? origin(plot),
            start: plot.enterFrom && plot.start ? origin(plot) : plot.start,
          })
      transitions.set(plot.name, {
        from,
        to: plot,
        elapsed: old ? 0 : -(plot.delay ?? 0),
        duration: plot.duration ?? (old ? animation.move : animation.draw),
        exiting: false,
      })
    }
    for (const [name, old] of previous) {
      if (next.has(name)) continue
      const motion = transitions.get(name)
      if (motion && motion.elapsed < 0) {
        transitions.delete(name)
        continue
      }
      const from = motion ? frame(motion) : old
      transitions.set(name, {
        from,
        to: { ...old, coords: old.start ?? origin(old), id: undefined },
        elapsed: 0,
        duration: animation.draw,
        exiting: true,
      })
    }
    setVisible(visiblePlots(plots, transitions))
  }, [plots, options.immediate, reduced])

  useAnimationClock(!options.paused && moving.current.size > 0, options.speed, (delta) => {
    const transitions = moving.current
    for (const [name, motion] of transitions) {
      motion.elapsed += delta
      if (motion.elapsed >= motion.duration) transitions.delete(name)
    }
    setVisible(visiblePlots([...target.current.values()], transitions))
    return transitions.size > 0
  })
  return visible
}
