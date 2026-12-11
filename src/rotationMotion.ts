type Axis = [number, number, number]
export type Rotation = { axis: Axis; orientation: 1 | -1 }
const tolerance = 1e-9
const dot = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0)
const cross = (a: number[], b: number[]): Axis => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

export function rotationForBasis(columns: number[][], forward: boolean): Rotation | undefined {
  const [a, b, c] = columns
  const dimension = columns.length
  if ((dimension !== 2 && dimension !== 3) || columns.some((column) => column.length !== dimension))
    return
  if (
    columns.some((column, i) =>
      columns.some((other, j) => Math.abs(dot(column, other) - Number(i === j)) > tolerance),
    )
  )
    return

  const orientation = forward ? 1 : -1
  if (dimension === 2) {
    if (a[0] * b[1] - a[1] * b[0] < 0) return
    return { axis: [0, 0, 1], orientation: a[1] < -tolerance ? (forward ? -1 : 1) : orientation }
  }
  if (dot(cross(a, b), c) < 0) return
  const skew: Axis = [b[2] - c[1], c[0] - a[2], a[1] - b[0]]
  const skewLength = Math.hypot(...skew)
  if (skewLength > tolerance)
    return { axis: [skew[0] / skewLength, skew[1] / skewLength, skew[2] / skewLength], orientation }
  if (a[0] + b[1] + c[2] > 0) return
  // At a half turn the skew part vanishes. A column of R + I still points along the rotation axis.
  const axisColumns = columns.map((column, i) => column.map((value, j) => value + Number(i === j)))
  const axis = axisColumns.reduce((best, column) =>
    Math.hypot(...column) > Math.hypot(...best) ? column : best,
  )
  const length = Math.hypot(...axis)
  return { axis: [axis[0] / length, axis[1] / length, axis[2] / length], orientation }
}

export function rotateBetween(from: number[], to: number[], motion: Rotation, t: number) {
  const { axis, orientation } = motion
  const a = [from[0], from[1], from[2] ?? 0],
    b = [to[0], to[1], to[2] ?? 0]
  const aHeight = dot(a, axis),
    bHeight = dot(b, axis)
  const aFlat = a.map((value, i) => value - aHeight * axis[i])
  const bFlat = b.map((value, i) => value - bHeight * axis[i])
  const aRadius = Math.hypot(...aFlat),
    bRadius = Math.hypot(...bFlat)
  if (aRadius < tolerance || bRadius < tolerance) return undefined
  const angle = Math.atan2(dot(cross(aFlat, bFlat), axis), dot(aFlat, bFlat))
  const turn = Math.abs(Math.abs(angle) - Math.PI) < tolerance ? orientation * Math.PI : angle
  const tangent = cross(axis, aFlat)
  const radius = aRadius * (1 - t) + bRadius * t
  const height = aHeight * (1 - t) + bHeight * t
  return from.map(
    (_, i) =>
      axis[i] * height +
      (radius * (Math.cos(turn * t) * aFlat[i] + Math.sin(turn * t) * tangent[i])) / aRadius,
  )
}
