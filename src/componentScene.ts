import { animation } from './config/animation.ts'
import { graphStyle } from './config/graph.ts'
import type { Plot } from './graphMotion.ts'
import type { VectorVisual } from './vectorConstruction.ts'

export function vectorComponentPlots(
  visual: VectorVisual,
  a: Plot,
  b: Plot,
  subtract: boolean,
): Plot[] {
  const zero = a.coords.map(() => 0)
  const total = a.coords.map((value, i) => value + (subtract ? -1 : 1) * b.coords[i])
  const axisVector = (axis: number, value: number) => zero.map((_, i) => (i === axis ? value : 0))
  if (visual.kind === 'component') {
    const axis = visual.axis!
    const first = axisVector(axis, a.coords[axis])
    const second = axisVector(axis, (subtract ? -1 : 1) * b.coords[axis])
    const end = axisVector(axis, total[axis])
    const label = 'xyz'[axis]
    return [
      { name: a.name + ' ' + label, coords: first, color: a.color },
      {
        name: (subtract ? '−' : '') + b.name + ' ' + label,
        coords: end,
        start: first,
        enterFrom: second,
        color: b.color,
        duration: animation.move,
      },
      {
        name: 'Sum ' + label,
        coords: end,
        color: graphStyle.resultColor,
        showOffset: true,
        duration: animation.move,
      },
    ]
  }
  if (visual.kind === 'decompose' || visual.kind === 'assemble') {
    const chains =
      visual.kind === 'assemble'
        ? [{ name: 'Result', coords: total, color: graphStyle.resultColor }]
        : [a, b]
    return chains.flatMap((plot) =>
      plot.coords.map((_, axis) => {
        const start = plot.coords.map((value, i) => (i < axis ? value : 0))
        const end = plot.coords.map((value, i) => (i <= axis ? value : 0))
        return {
          name: plot.name + ' ' + 'xyz'[axis],
          coords: end,
          start,
          color: plot.color,
          role: 'guide' as const,
          delay: axis * animation.componentInterval,
        }
      }),
    )
  }
  return []
}
