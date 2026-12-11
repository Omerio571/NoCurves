export const dragPrecisionOptions = [
  { places: 0, label: 'Integer' },
  { places: 1, label: '1 decimal' },
  { places: 2, label: '2 decimals' },
  { places: 3, label: '3 decimals' },
] as const

export type DragPrecision = (typeof dragPrecisionOptions)[number]['places']
export const defaultDragPrecision: DragPrecision = 0

export function readDragPrecision(value: unknown): DragPrecision {
  return (
    dragPrecisionOptions.find(({ places }) => places === value || String(places) === value)
      ?.places ?? defaultDragPrecision
  )
}
