import { graphStyle } from './config/graph.ts'
import { calculate, parseCell } from './math.ts'
import type { Value } from './math.ts'
import type { Plot } from './graphMotion.ts'
import type { Demonstration } from './visualDemonstrations.ts'

const [blue, orange, violet] = graphStyle.objectColors
const green = graphStyle.resultColor
const column = (...coords: number[]): Value => ({
  kind: 'vector',
  cells: coords.map((entry) => [parseCell(String(entry))]),
})
const matrix = (rows: number[][]): Value => ({
  kind: 'matrix',
  cells: rows.map((row) => row.map((entry) => parseCell(String(entry)))),
})
const coordinates = (value: Value) => value.cells.map(([entry]) => entry.toNumber())
const notation = (value: Value) => '(' + value.cells.flat().join(', ') + ')'

const input = column(3, 1)
const direction = column(1, 1)
const projected = calculate('project', input, direction).value
const dot = calculate('dot', input, direction).value.cells[0][0]
const lengthSquared = calculate('dot', direction, direction).value.cells[0][0]
const inputArrow = {
  name: 'v',
  coords: coordinates(input),
  color: green,
  enterFrom: coordinates(input),
}

function guide(name: string, start: number[], coords: number[], color: string): Plot {
  return { name, start, coords, color, role: 'outline' }
}

const targetLine = {
  ...guide('Projection line', [-6, -6], [6, 6], violet),
  fit: false,
  reference: true,
}
const directionArrow = { name: 'd', coords: coordinates(direction), color: violet }
const projectionArrow = { name: 'Projection', coords: coordinates(projected), color: blue }
const residual = guide('Perpendicular residual', coordinates(projected), coordinates(input), orange)
const rightAngle = [
  guide('Right angle 1', [1.8, 1.8], [2, 1.6], orange),
  guide('Right angle 2', [2, 1.6], [2.2, 1.8], orange),
]

const map = matrix([
  [2, 1],
  [0, 1],
])
const eigenvector = column(1, 0)
const otherVector = column(0, 2)
const mapped = (input: Value) => calculate('multiply', map, input).value
const eigenline = {
  ...guide('Eigenvector line', [-6, 0], [6, 0], blue),
  fit: false,
  reference: true,
}
const eigenArrow = {
  name: 'u',
  coords: coordinates(eigenvector),
  color: blue,
  enterFrom: coordinates(eigenvector),
}
const otherArrow = {
  name: 'w',
  coords: coordinates(otherVector),
  color: orange,
  enterFrom: coordinates(otherVector),
}
const mappedEigenArrow = { ...eigenArrow, coords: coordinates(mapped(eigenvector)) }
const mappedOtherArrow = { ...otherArrow, coords: coordinates(mapped(otherVector)) }

const alternateBasis = matrix([
  [1, 1],
  [1, -1],
])
const newCoordinates = calculate('changeBasis', alternateBasis, input).value
const alternateFirst = { name: '2b₁', coords: [2, 2], color: blue }
const alternateSecond = { name: '1b₂', start: [2, 2], coords: coordinates(input), color: orange }

export const coordinateDemonstrations: Demonstration[] = [
  {
    title: 'Project a vector onto a line',
    source: 'https://www.3blue1brown.com/lessons/dot-products/',
    frames: [
      {
        title: 'Choose the target direction',
        text: 'The purple line runs through d. Predict where the tip of v will land if it moves straight toward that line.',
        formula: 'v = ' + notation(input) + ' · d = ' + notation(direction),
        geometry: [targetLine, directionArrow, inputArrow],
      },
      {
        title: 'Find the scale along the line',
        text: 'Take the dot product with d, then divide by its squared length. The result tells you how many copies of d to use.',
        formula:
          '(v · d) / (d · d) = ' + dot + ' / ' + lengthSquared + ' = ' + dot.div(lengthSquared),
        geometry: [targetLine, directionArrow, inputArrow, projectionArrow],
      },
      {
        title: 'Check the right angle',
        text: 'The blue arrow lands on the target line. The orange segment meets the line at a right angle, confirming the projection.',
        formula: 'proj₍d₎ v = ' + notation(projected) + ',   (v − proj₍d₎ v) · d = 0',
        geometry: [
          targetLine,
          directionArrow,
          { ...inputArrow, reference: true },
          projectionArrow,
          residual,
          ...rightAngle,
        ],
      },
    ],
  },
  {
    title: 'Find a direction a matrix preserves',
    source: 'https://www.3blue1brown.com/lessons/eigenvalues/',
    frames: [
      {
        title: 'Pick two directions to compare',
        text: 'Start with the blue vector on the horizontal line and the orange vector pointing straight up. Which will stay on its line?',
        formula: 'A = [2, 1; 0, 1]',
        geometry: [eigenline, eigenArrow, otherArrow],
      },
      {
        title: 'Move both vectors with the grid',
        text: 'The blue vector doubles along the same line. The orange vector turns as it moves right, so it leaves its original line.',
        matrix: map,
        showBasisVectors: false,
        geometry: [
          eigenline,
          { ...otherArrow, name: 'Original w', reference: true },
          mappedEigenArrow,
          mappedOtherArrow,
        ],
      },
      {
        title: 'Read the eigenvalue from the stretch',
        text: 'The blue vector is an eigenvector because A only scales it. The scale factor is the eigenvalue.',
        formula: 'Au = ' + notation(mapped(eigenvector)) + ' = 2u,   λ = 2',
        matrix: map,
        showBasisVectors: false,
        geometry: [eigenline, mappedEigenArrow, { ...mappedOtherArrow, reference: true }],
      },
    ],
  },
  {
    title: 'Describe one vector in two bases',
    source: 'https://www.3blue1brown.com/lessons/change-of-basis/',
    frames: [
      {
        title: 'Locate the endpoint on the original grid',
        text: 'From the origin, go three horizontal steps and one vertical step. That gives the green vector its standard coordinates.',
        formula: 'v = ' + notation(input),
        geometry: [inputArrow],
      },
      {
        title: 'Lay a different grid over the same vector',
        text: 'Use the diagonal directions (1, 1) and (1, −1) as the two new basis vectors. The green endpoint stays in place.',
        formula: 'P = [1, 1; 1, −1]',
        matrix: alternateBasis,
        basisLabels: ['b₁', 'b₂'],
        geometry: [inputArrow],
      },
      {
        title: 'Count the steps along the new directions',
        text: 'Take two steps along the blue direction and one along the orange direction. Both coordinate systems locate the same endpoint.',
        formula: 'P' + notation(newCoordinates) + ' = ' + notation(input),
        matrix: alternateBasis,
        basisLabels: ['b₁', 'b₂'],
        geometry: [inputArrow, alternateFirst, alternateSecond],
      },
    ],
  },
]
