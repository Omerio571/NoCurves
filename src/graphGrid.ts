import { cameraSettings, graphStyle } from './config/graph.ts'
import type { Point } from './graphCamera.ts'

const { width, height } = graphStyle
type Range = [number, number]
const keepVisible = (start: number, end: number) =>
  [Math.min(start, end), Math.max(start, end)] as Range

export const coordinateAxes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
const coordinatePlanes = [
  [0, 1],
  [0, 2],
  [1, 2],
] as const

export function mostVisiblePlane(project: (coords: number[]) => Point) {
  const origin = project([])
  const tips = coordinateAxes.map((axis) => project(axis))
  // A unit square has its largest projected area when it faces the camera.
  const area = ([a, b]: (typeof coordinatePlanes)[number]) =>
    Math.abs(
      (tips[a][0] - origin[0]) * (tips[b][1] - origin[1]) -
        (tips[a][1] - origin[1]) * (tips[b][0] - origin[0]),
    )
  return coordinatePlanes.reduce((best, candidate) =>
    area(candidate) > area(best) ? candidate : best,
  )
}

export function visiblePlane(origin: Point, xTip: Point, yTip: Point, viewportHeight = height) {
  const [a, c] = [xTip[0] - origin[0], xTip[1] - origin[1]]
  const [b, d] = [yTip[0] - origin[0], yTip[1] - origin[1]]
  const determinant = a * d - b * c
  const span = Math.max(Math.hypot(a, c), Math.hypot(b, d))
  if (!span || Math.abs(determinant) < 1e-10 * span * span) return null
  const corners: Point[] = [
    [0, 0],
    [width, 0],
    [0, viewportHeight],
    [width, viewportHeight],
  ]
  const points = corners.map(([x, y]) => {
    const dx = x - origin[0],
      dy = y - origin[1]
    return [(d * dx - b * dy) / determinant, (a * dy - c * dx) / determinant]
  })
  const xs = points.map(([x]) => x),
    ys = points.map(([, y]) => y)
  return {
    x: keepVisible(Math.min(...xs), Math.max(...xs)),
    y: keepVisible(Math.min(...ys), Math.max(...ys)),
    pixelsPerUnit: Math.abs(determinant) / span,
  }
}

export function gridInterval(pixelsPerUnit: number, span = 0) {
  const desired = Math.max(
    cameraSettings.gridTargetPixels / pixelsPerUnit,
    span / cameraSettings.gridMaxTicks,
  )
  const power = 10 ** Math.floor(Math.log10(desired))
  const leading = desired / power
  return (leading <= 1 ? 1 : leading <= 2 ? 2 : leading <= 5 ? 5 : 10) * power
}

export function gridValues([min, max]: Range, interval: number) {
  const first = Math.ceil(min / interval),
    last = Math.floor(max / interval)
  const count = Math.min(cameraSettings.gridMaxTicks + 1, Math.max(0, last - first + 1))
  return Array.from({ length: count }, (_, i) => (first + i) * interval)
}

export function gridLabel(value: number, interval: number) {
  const decimals = Math.max(0, -Math.floor(Math.log10(interval) + 1e-10))
  return (Math.abs(value) < interval / 2 ? 0 : value).toFixed(Math.min(12, decimals))
}

export function visibleAxis(origin: Point, tip: Point, viewportHeight = height): Range | null {
  let min = -Infinity,
    max = Infinity
  for (const [i, edge] of [width, viewportHeight].entries()) {
    const delta = tip[i] - origin[i]
    if (Math.abs(delta) < 1e-12) {
      if (origin[i] < 0 || origin[i] > edge) return null
      continue
    }
    const range = keepVisible(-origin[i] / delta, (edge - origin[i]) / delta)
    min = Math.max(min, range[0])
    max = Math.min(max, range[1])
  }
  return Number.isFinite(min) && Number.isFinite(max) && min <= max ? [min, max] : null
}
