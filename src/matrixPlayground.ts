import { evaluate, determinant } from './math.ts'
import type { Equation, ObjectEntry } from './mathObjects.ts'
import { makeGraphScene } from './graphScene.ts'
import type { Plot } from './graphMotion.ts'
import { graphStyle } from './config/graph.ts'
import { matrixColumns } from './matrixScene.ts'

export const matrixPresets = {
  Shear: [
    ['1', '2'],
    ['0', '1'],
  ],
  Rotation: [
    ['0', '-1'],
    ['1', '0'],
  ],
  Stretch: [
    ['2', '0'],
    ['0', '1/2'],
  ],
  Reflection: [
    ['-1', '0'],
    ['0', '1'],
  ],
  'Collapse to a line': [
    ['1', '1'],
    ['0', '0'],
  ],
}
export type MatrixPreset = keyof typeof matrixPresets

const equation: Equation = { name: 'image', op: 'multiply', a: 'A', b: 'v' }

export function playgroundMatrix(preset: MatrixPreset): ObjectEntry {
  return {
    id: 'playground-matrix',
    name: 'A',
    kind: 'matrix',
    cells: matrixPresets[preset].map((row) => [...row]),
  }
}

export function playgroundVector(): ObjectEntry {
  return { id: 'playground-vector', name: 'v', kind: 'vector', cells: [['-1'], ['2']] }
}

export function playgroundScene(matrix: ObjectEntry, vector: ObjectEntry) {
  const objects = [matrix, vector]
  const result = evaluate(objects, [equation])
  const value = result.values.get(matrix.name)
  const image = result.values.get(equation.name)
  const signedArea = value && determinant(value.cells)
  const columns = matrixColumns(value)
  const scene = makeGraphScene(
    objects,
    result.values,
    equation,
    result.calculations.get(equation.name)?.steps.at(-1),
    'components',
  )
  const plots = scene.motion
    .filter((plot) => plot.role !== 'outline')
    .map((plot) => {
      const column = ['A e₁', 'A e₂'].indexOf(plot.name)
      if (column >= 0)
        return { ...plot, name: ['Ae₁', 'Ae₂'][column], color: graphStyle.objectColors[column] }
      return plot.name === equation.name ? { ...plot, name: 'Av' } : plot
    })
  if (signedArea?.n === 0n) {
    const direction = columns.find((column) => Math.hypot(...column) > 0)
    const range = direction && Math.hypot(...direction)
    const collapse: Plot =
      direction && range
        ? {
            name: 'Image line',
            role: 'outline',
            start: direction.map((entry) => (-12 * entry) / range),
            coords: direction.map((entry) => (12 * entry) / range),
            fit: false,
            color: graphStyle.comparisonGrid,
          }
        : { name: 'Image point', coords: [0, 0], scalar: true, color: graphStyle.comparisonGrid }
    if (collapse.coords.every(Number.isFinite)) plots.push(collapse)
  }
  if (value && !scene.grid)
    columns.forEach((coords, i) =>
      plots.push({ name: '$grid' + i, coords, role: 'grid', color: graphStyle.resultColor }),
    )
  return { plots, grid: Boolean(value), image, signedArea, errors: result.errors }
}
