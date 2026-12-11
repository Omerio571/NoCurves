import assert from 'node:assert/strict'
import test from 'node:test'
import { calculate, evaluate, parseCell } from '../src/math.ts'

const value = (kind, cells) => ({
  kind,
  cells: cells.map((row) => row.map((cell) => parseCell(String(cell)))),
})
const output = (result) => result.value.cells.map((row) => row.map(String))

test('parses equivalent expressions with exact fractions and variables', () => {
  assert.equal(String(parseCell('−(1/3 + 0.25) × 2')), '-7/6')
  assert.equal(String(parseCell('x/2', () => parseCell('5/3'))), '5/6')
  assert.throws(() => parseCell('3/0'), /division by zero/i)
})

test('adds vectors entry by entry without mutating the input', () => {
  const a = value('vector', [['1/3'], [2]])
  const b = value('vector', [['1/6'], [-2]])
  const result = calculate('add', a, b)
  assert.deepEqual(output(result), [['1/2'], ['0']])
  assert.deepEqual(
    result.steps.map((step) => step.stage),
    ['inputs', 'translate', undefined, undefined, 'result'],
  )
  assert.equal(String(a.cells[0][0]), '1/3')
})

test('multiplies rectangular matrices and rejects incompatible dimensions', () => {
  const a = value('matrix', [
    [1, 2, 3],
    [4, 5, 6],
  ])
  const b = value('matrix', [[1], [0], [-1]])
  assert.deepEqual(output(calculate('multiply', a, b)), [['-2'], ['-2']])
  assert.throws(() => calculate('multiply', b, a), /one column for each row/)
  assert.throws(() => calculate('determinant', a), /square/)
  assert.throws(() => calculate('add', a, b), /same shape/)
})

test('reduces dependent rows and reports a singular inverse', () => {
  const matrix = value('matrix', [
    [1, 2],
    [2, 4],
  ])
  assert.deepEqual(output(calculate('determinant', matrix)), [['0']])
  assert.deepEqual(output(calculate('rref', matrix)), [
    ['1', '2'],
    ['0', '0'],
  ])
  assert.throws(() => calculate('inverse', matrix), /singular/)
  assert.deepEqual(
    output(
      calculate(
        'inverse',
        value('matrix', [
          [2, 1],
          [1, 1],
        ]),
      ),
    ),
    [
      ['1', '-1'],
      ['-1', '2'],
    ],
  )
})

test('keeps exact values during vector projection', () => {
  const a = value('vector', [[1], [0]])
  const b = value('vector', [[1], [1]])
  assert.deepEqual(output(calculate('project', a, b)), [['1/2'], ['1/2']])
  assert.throws(() => calculate('project', a, value('vector', [[0], [0]])), /zero vector/)
})

test('finds repeated eigenvalues and distinguishes diagonalizable matrices from defective matrices', () => {
  const diagonalizable = value('matrix', [
    [2, 0],
    [0, 2],
  ])
  const defective = value('matrix', [
    [2, 1],
    [0, 2],
  ])
  assert.deepEqual(output(calculate('eigenvalues', defective)), [['2', '2']])
  assert.deepEqual(output(calculate('eigenvectors', defective)), [['-1'], ['0']])
  assert.deepEqual(output(calculate('diagonalize', diagonalizable)), [
    ['2', '0'],
    ['0', '2'],
  ])
  assert.throws(() => calculate('diagonalize', defective), /only one independent eigenvector/)
  assert.throws(
    () =>
      calculate(
        'eigenvalues',
        value('matrix', [
          [0, -1],
          [1, 0],
        ]),
      ),
    /complex/,
  )
  assert.throws(
    () =>
      calculate(
        'eigenvalues',
        value('matrix', [
          [0, 2],
          [1, 0],
        ]),
      ),
    /irrational/,
  )
})

test('evaluates named objects and chained results and reports missing or cyclic references', () => {
  const objects = [
    { id: 's', name: 's', kind: 'scalar', cells: [['1/2']] },
    { id: 'u', name: 'u', kind: 'vector', cells: [['2 × s'], ['1']] },
  ]
  const equations = [
    { name: 'v', op: 'scale', a: 's', b: 'u' },
    { name: 'r', op: 'dot', a: 'u', b: 'v' },
  ]
  const { values, errors } = evaluate(objects, equations)
  assert.equal(errors.size, 0)
  assert.equal(String(values.get('r').cells[0][0]), '1')
  const cycle = evaluate([{ ...objects[0], cells: [['s + 1']] }, objects[1]], equations)
  assert.match(cycle.errors.get('s'), /circle/)
  assert.match(cycle.errors.get('v'), /circle/)
  const derived = evaluate(
    [...objects, { id: 'k', name: 'k', kind: 'scalar', cells: [['r/2']] }],
    equations,
  )
  assert.equal(String(derived.values.get('k').cells[0][0]), '1/2')
  assert.match(evaluate([objects[0]], equations).errors.get('v'), /available second object/)
})
