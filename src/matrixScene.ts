import type { Plot } from './graphMotion.ts'
import type { Value } from './mathObjects.ts'

export function matrixColumns(matrix: Value | undefined): number[][] {
  if (matrix?.kind !== 'matrix') return []
  return matrix.cells[0].map((_, column) => matrix.cells.map((row) => row[column].toNumber()))
}

export function matrixOutline(name: string, basis: number[][], color: string): Plot[] {
  const dimension = basis[0]?.length ?? 0
  if (dimension < 2 || dimension > 3 || basis.length < 2 || basis.length > 3) return []

  // Each edge adds one column to a corner whose other columns are already included.
  const corner = (mask: number) =>
    basis[0].map((_, axis) =>
      basis.reduce((sum, column, i) => sum + (mask & (1 << i) ? column[axis] : 0), 0),
    )
  return Array.from({ length: 1 << basis.length }, (_, mask) =>
    basis.flatMap((_, axis): Plot[] =>
      mask & (1 << axis)
        ? []
        : [
            {
              name: name + ' edge ' + mask + '-' + axis,
              role: 'outline',
              start: corner(mask),
              coords: corner(mask | (1 << axis)),
              color,
            },
          ],
    ),
  ).flat()
}

export function matrixPlots(name: string, basis: number[][], color: string): Plot[] {
  if (!basis.length || !basis.flat().every(Number.isFinite)) return []
  return [
    ...basis.map((coords, i) => ({
      name: name + ' e' + '₁₂₃₄₅₆₇₈'[i],
      coords,
      color,
      scalar: coords.length === 1,
    })),
    ...matrixOutline(name, basis, color),
  ]
}
