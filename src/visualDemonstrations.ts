import { animation } from './config/animation.ts'
import { graphStyle } from './config/graph.ts'
import type { Plot } from './graphMotion.ts'
import { calculate, parseCell } from './math.ts'
import { matrixColumns } from './matrixScene.ts'
import type { Step, Value } from './mathObjects.ts'
import { rotationForBasis } from './rotationMotion.ts'
import { coordinateDemonstrations } from './coordinateDemonstrations.ts'

export type DemonstrationFrame = Step & {
  title?: string
  matrix?: Value
  point?: Value
  area?: boolean
  rotate?: boolean
  focusColumn?: number
  traceGridLine?: boolean
  geometry?: Plot[]
  basisLabels?: [string, string]
  showBasisVectors?: boolean
}

export type Demonstration = { title: string; source: string; frames: DemonstrationFrame[] }

function value(kind: Value['kind'], rows: number[][]): Value {
  return { kind, cells: rows.map((row) => row.map((entry) => parseCell(String(entry)))) }
}

const identity = value('matrix', [
  [1, 0],
  [0, 1],
])
const shear = value('matrix', [
  [1, 2],
  [0, 1],
])
const stretch = value('matrix', [
  [2, 0],
  [0, 1],
])
const reflection = value('matrix', [
  [-2, 1],
  [0, 1],
])
const collapse = value('matrix', [
  [2, 1],
  [0, 0],
])
const quarterTurn = value('matrix', [
  [0, -1],
  [1, 0],
])
const unevenScale = value('matrix', [
  [2, 0],
  [0, 0.5],
])
const mirror = value('matrix', [
  [-1, 0],
  [0, 1],
])
const original = value('vector', [[-1], [2]])
const multiply = (left: Value, right: Value) => calculate('multiply', left, right).value
const sheared = multiply(shear, original)
const composed = multiply(stretch, shear)
const reversed = multiply(shear, stretch)
const rows = (matrix: Value) => '[' + matrix.cells.map((row) => row.join(', ')).join('; ') + ']'
const vector = (point: Value) => '(' + point.cells.flat().join(', ') + ')'
const determinant = (matrix: Value) => calculate('determinant', matrix).value.cells[0][0]
const coordinates = (x: number, y: number) => [parseCell(String(x)), parseCell(String(y))]
const backwardStep = { label: '−Ae₁', start: coordinates(0, 0), end: coordinates(-1, 0) }
const shearCheckpoints: Plot[] = [
  {
    name: 'Start (0, 0)',
    coords: [0, 0],
    role: 'checkpoint',
    color: graphStyle.objectColors[0],
    enterFrom: [0, 0],
  },
  {
    name: 'Join (−1, 0)',
    coords: [-1, 0],
    role: 'checkpoint',
    color: graphStyle.objectColors[1],
    enterFrom: [-1, 0],
  },
]
const start: DemonstrationFrame = {
  title: 'Start with the original grid',
  text: 'Start with two unit vectors. Their directions set the two families of grid lines.',
  matrix: identity,
  point: original,
}

const transformationSource = 'https://www.3blue1brown.com/lessons/linear-transformations/'

function transformation(
  title: string,
  matrix: Value,
  explanation: { columns: string; grid: string; point: string; rotate?: boolean },
) {
  const [first, second] = matrixColumns(matrix)
  const image = multiply(matrix, original)
  return {
    title,
    source: transformationSource,
    frames: [
      { ...start, rotate: explanation.rotate },
      {
        title: 'Read where each basis vector goes',
        text: explanation.columns,
        formula:
          'A = ' +
          rows(matrix) +
          ' · Ae₁ = (' +
          first.join(', ') +
          '), Ae₂ = (' +
          second.join(', ') +
          ')',
        matrix: identity,
        point: original,
        rotate: explanation.rotate,
      },
      {
        title: 'Compare the two grids',
        text: explanation.grid,
        matrix,
        point: image,
        rotate: explanation.rotate,
      },
      {
        title: 'Follow the same input vector',
        text: explanation.point,
        formula: 'v = ' + vector(original) + ' → Av = ' + vector(image),
        matrix,
        point: image,
        rotate: explanation.rotate,
      },
    ],
  }
}

export const visualDemonstrations: Demonstration[] = [
  {
    title: 'Shear the grid',
    source: transformationSource,
    frames: [
      start,
      {
        title: 'Read the first column',
        text: 'The first column is (1, 0). The first basis vector stays put, so horizontal grid lines stay horizontal.',
        formula: 'Ae₁ = (1, 0)',
        matrix: identity,
        point: original,
        focusColumn: 0,
      },
      {
        title: 'Move the second basis vector',
        text: 'Keep the first basis vector fixed. Move the second to (2, 1) and watch the grid shear.',
        formula: 'A = ' + rows(shear),
        matrix: shear,
        point: sheared,
        focusColumn: 1,
      },
      {
        title: 'Trace one original grid line',
        text: 'The vertical line x = 1 maps to a slanted line. Each step up one unit now also moves two units right.',
        formula: '(1, t) → (1 + 2t, t)',
        matrix: shear,
        point: sheared,
        traceGridLine: true,
      },
      {
        title: 'Start at the origin and step back',
        text: 'Both e₁ and −Ae₁ start at (0, 0). In this shear Ae₁ = e₁, so −Ae₁ points left to (−1, 0).',
        formula: '−Ae₁: (0, 0) → (−1, 0)',
        matrix: shear,
        focusColumn: 0,
        arrows: [backwardStep],
        geometry: shearCheckpoints,
      },
      {
        title: 'Assemble the result from the new basis',
        text: 'The blue arrow runs from Start to Join. The orange 2Ae₂ arrow begins at Join and ends at (3, 2).',
        formula: 'Av = −1(1, 0) + 2(2, 1) = ' + vector(sheared),
        matrix: shear,
        point: sheared,
        arrows: [
          backwardStep,
          { label: '2Ae₂', start: coordinates(-1, 0), end: coordinates(3, 2) },
        ],
        geometry: shearCheckpoints,
      },
    ],
  },
  {
    title: 'Multiply matrices by composing maps',
    source: 'https://www.3blue1brown.com/lessons/matrix-multiplication/',
    frames: [
      start,
      {
        title: 'Apply B first',
        text: 'Apply B first. It shears the grid while leaving horizontal spacing alone.',
        formula: 'B = ' + rows(shear) + ' · Bv = ' + vector(sheared),
        matrix: shear,
        point: sheared,
      },
      {
        title: 'Apply A to the sheared grid',
        text: 'Now apply A. It doubles the horizontal coordinate of every point on the sheared grid.',
        formula: 'AB = ' + rows(composed) + ' · (AB)v = ' + vector(multiply(composed, original)),
        matrix: composed,
        point: multiply(composed, original),
      },
      {
        title: 'Reverse the order',
        text: 'Reverse the order. Stretching before shearing changes where the same input lands.',
        formula: 'BA = ' + rows(reversed) + ' · (BA)v = ' + vector(multiply(reversed, original)),
        matrix: reversed,
        point: multiply(reversed, original),
      },
    ],
  },
  {
    title: 'Determinant measures signed area',
    source: 'https://www.3blue1brown.com/lessons/determinant/',
    frames: [
      {
        title: 'Start with unit area',
        text: 'Start with the square spanned by the two unit vectors. Its area is one.',
        formula: 'det(I) = ' + determinant(identity),
        matrix: identity,
        area: true,
      },
      {
        title: 'Stretch the square',
        text: 'Stretch the square horizontally. The new area is twice as large, with the same orientation.',
        formula: 'det(' + rows(stretch) + ') = ' + determinant(stretch),
        matrix: stretch,
        area: true,
      },
      {
        title: 'Reverse the orientation',
        text: 'Reflect and shear the grid. The area is still two, and the negative sign records the reversed orientation.',
        formula: 'det(' + rows(reflection) + ') = ' + determinant(reflection),
        matrix: reflection,
        area: true,
      },
      {
        title: 'Collapse the square to a line',
        text: 'Both basis vectors now lie on the horizontal axis. The square collapses to a line and has zero area.',
        formula: 'det(' + rows(collapse) + ') = ' + determinant(collapse),
        matrix: collapse,
        area: true,
      },
    ],
  },
  transformation('Rotate the grid', quarterTurn, {
    columns:
      'The first column points up and the second points left. Together they specify a quarter turn counterclockwise.',
    grid: 'The basis vectors stay perpendicular and keep their lengths. Each family of grid lines turns 90 degrees.',
    point: 'The point two units up and one unit left lands two units left and one unit down.',
    rotate: true,
  }),
  transformation('Stretch and compress the grid', unevenScale, {
    columns:
      'The first column doubles the horizontal unit. The second reduces the vertical unit by half.',
    grid: 'The grid keeps right angles. Compare the wider columns and shorter rows with the original square grid.',
    point:
      'Double the horizontal coordinate and halve the vertical coordinate. Their signs stay the same.',
  }),
  transformation('Reflect the grid', mirror, {
    columns:
      'The first column reverses the horizontal direction. The second leaves the vertical direction in place.',
    grid: 'The image grid lands on the same grid lines. Watch the horizontal basis arrow to see that left and right have swapped.',
    point: 'The input point crosses the vertical axis and stays at the same height.',
  }),
  ...coordinateDemonstrations,
]

export function hasTransformedGrid(frame: DemonstrationFrame) {
  return Boolean(frame.matrix && frame.matrix !== identity)
}

export function demonstrationPlots(frame: DemonstrationFrame): Plot[] {
  const colors = graphStyle.objectColors
  const columns = matrixColumns(frame.matrix)
  const rotation = frame.rotate ? rotationForBasis(columns, true) : undefined
  const plots = columns.flatMap((coords, i): Plot[] => [
    {
      name: '$grid' + i,
      role: 'grid',
      coords,
      color: colors[i],
      duration: animation.transform,
      rotation,
      enterFrom: coords,
    },
  ])
  if (frame.showBasisVectors !== false)
    columns.forEach((coords, i) =>
      plots.push({
        name: frame.basisLabels?.[i] ?? 'e' + '₁₂'[i],
        coords,
        color: colors[i],
        duration: animation.transform,
        rotation,
        enterFrom: coords,
        reference: frame.focusColumn !== undefined && frame.focusColumn !== i,
      }),
    )
  if (hasTransformedGrid(frame) && frame.showBasisVectors !== false) {
    matrixColumns(identity).forEach((coords, i) =>
      plots.push({ name: 'Original e' + '₁₂'[i], coords, color: colors[i], reference: true }),
    )
  }
  if (frame.point)
    plots.push({
      name: 'v',
      coords: frame.point.cells.map(([entry]) => entry.toNumber()),
      color: graphStyle.resultColor,
      duration: animation.transform,
      rotation,
    })
  if (frame.point && frame.point !== original)
    plots.push({
      name: 'Original v',
      coords: original.cells.map(([entry]) => entry.toNumber()),
      color: graphStyle.resultColor,
      reference: true,
    })
  if (frame.traceGridLine && frame.matrix) {
    const matrix = frame.matrix
    const mapped = (x: number, y: number) =>
      multiply(matrix, value('vector', [[x], [y]])).cells.map(([entry]) => entry.toNumber())
    plots.push(
      {
        name: 'Original x = 1',
        start: [1, 0],
        coords: [1, 2],
        color: colors[1],
        reference: true,
      },
      {
        name: 'Image of x = 1',
        start: mapped(1, 0),
        coords: mapped(1, 2),
        color: colors[1],
      },
    )
  }
  frame.arrows?.forEach(({ label, start, end }, i) =>
    plots.push({
      name: label,
      start: start?.map((entry) => entry.toNumber()),
      coords: end.map((entry) => entry.toNumber()),
      color: colors[i],
    }),
  )
  if (frame.geometry) plots.push(...frame.geometry)
  return plots
}
