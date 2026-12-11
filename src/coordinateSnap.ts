import type { DragPrecision } from './config/dragPrecision.ts'
import type { ObjectEntry } from './mathObjects.ts'

function shiftDecimal(value: number, places: number) {
  const [digits, exponent = '0'] = String(value).split('e')
  return Number(digits + 'e' + (Number(exponent) + places))
}

export function snapCoordinate(value: number, precision: DragPrecision) {
  const scaled = shiftDecimal(Math.abs(value), precision)
  if (!Number.isFinite(scaled)) return value
  // Shift in decimal notation so values like 1.005 land on their intended half step.
  const rounded = Math.round(scaled)
  return rounded === 0 ? 0 : Math.sign(value) * shiftDecimal(rounded, -precision)
}

export function changedDragCoordinates(
  origin: number[],
  offsets: number[],
  precision: DragPrecision,
  last: number[],
) {
  return origin.map((value, axis) => {
    const offset = offsets[axis]
    if (offset === undefined) return undefined
    // Projection roundoff should never turn an untouched axis into an edit.
    if (Math.abs(offset) < 1e-10 && last[axis] === value) return undefined
    const snapped = snapCoordinate(value + offset, precision)
    return snapped === last[axis] ? undefined : snapped
  })
}

export function applyDraggedCoordinates(object: ObjectEntry, changes: (number | undefined)[]) {
  const cells = object.cells.map((row, axis) => {
    const value = changes[axis]
    return value === undefined || !Number.isFinite(value) || row[0] === String(value)
      ? row
      : [String(value)]
  })
  return cells.every((row, axis) => row === object.cells[axis]) ? object : { ...object, cells }
}
