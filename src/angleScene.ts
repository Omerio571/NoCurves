import type { Plot } from './graphMotion.ts'

export function angleOutline(a: number[], b: number[], color: string): Plot[] {
  const lengthA = Math.hypot(...a)
  const lengthB = Math.hypot(...b)
  if (a.length < 2 || !lengthA || !lengthB) return []
  const u = a.map((value) => value / lengthA)
  const v = b.map((value) => value / lengthB)
  const dot = Math.max(
    -1,
    Math.min(
      1,
      u.reduce((sum, value, i) => sum + value * v[i], 0),
    ),
  )
  const angle = Math.acos(dot)
  if (angle < 1e-8) return []
  let perpendicular = v.map((value, i) => value - dot * u[i])
  // For opposite directions, choose a stable plane using the least aligned axis.
  if (Math.hypot(...perpendicular) < 1e-8) {
    const axis = u.reduce((best, value, i) => (Math.abs(value) < Math.abs(u[best]) ? i : best), 0)
    perpendicular = u.map((value, i) => Number(i === axis) - u[axis] * value)
  }
  const normalLength = Math.hypot(...perpendicular)
  const radius = Math.min(lengthA, lengthB) / 3
  const segments = 24
  const point = (index: number) => {
    const t = (angle * index) / segments
    return u.map(
      (value, i) =>
        radius * (value * Math.cos(t) + (perpendicular[i] / normalLength) * Math.sin(t)),
    )
  }
  return Array.from({ length: segments }, (_, i) => ({
    name: '$angle-' + i,
    role: 'outline',
    start: point(i),
    coords: point(i + 1),
    color,
  }))
}
