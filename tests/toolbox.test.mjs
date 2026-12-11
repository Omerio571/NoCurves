import assert from 'node:assert/strict'
import test from 'node:test'
import { calculate, evaluate, parseCell } from '../src/math.ts'
import { formulas } from '../src/formulas.ts'
import { rotateBetween, rotationForBasis } from '../src/rotationMotion.ts'

const vector = (...components) => ({
  kind: 'vector',
  cells: components.map((value) => [parseCell(String(value))]),
})
const matrix = (...rows) => ({
  kind: 'matrix',
  cells: rows.map((row) => row.map((value) => parseCell(String(value)))),
})
const cells = (result) => result.value.cells.map((row) => row.map(String))

test('cross products are oriented, perpendicular, and limited to 3D', () => {
  const a = vector(1, 0, 0),
    b = vector(0, 1, 0)
  const cross = calculate('cross', a, b)
  assert.deepEqual(cells(cross), [['0'], ['0'], ['1']])
  assert.deepEqual(cells(calculate('cross', b, a)), [['0'], ['0'], ['-1']])
  assert.deepEqual(cells(calculate('dot', a, cross.value)), [['0']])
  assert.throws(() => calculate('cross', vector(1, 0), vector(0, 1)), /3D/)
})

test('norms, normalization, distance, and angles retain exact results', () => {
  assert.deepEqual(cells(calculate('magnitude', vector(3, 4))), [['5']])
  assert.deepEqual(cells(calculate('normalize', vector(3, 4))), [['3/5'], ['4/5']])
  const irrational = calculate('distance', vector(1, 1), vector(0, 0)).value
  assert.equal(irrational.exact.type, 'root')
  assert.equal(String(irrational.exact.radicand), '2')
  const unit = calculate('normalize', vector(1, 1)).value
  assert.equal(unit.exact.type, 'root-denominator')
  assert.equal(String(unit.exact.radicand), '2')
  assert.equal(calculate('dot', unit, vector(1, 0)).value.exact.type, 'root-denominator')
  assert.deepEqual(cells(calculate('dot', unit, unit)), [['1']])
  assert.throws(() => calculate('normalize', vector(0, 0)), /zero vector/)
  assert.throws(() => calculate('angle', vector(1, 0), vector(0, 0)), /zero vector/)
  const angle = calculate('angle', vector(1, 0), vector(0, 1))
  assert.equal(angle.value.exact.text, 'arccos(0)')
  assert.equal(Number.parseFloat(angle.value.exact.approximation), 90)
})

test('REF, RREF, and rank-nullity handle rectangular dependent matrices', () => {
  const a = matrix([1, 2, 3], [0, 2, 4], [0, 0, 0])
  assert.deepEqual(cells(calculate('ref', a)), [
    ['1', '2', '3'],
    ['0', '1', '2'],
    ['0', '0', '0'],
  ])
  assert.deepEqual(cells(calculate('rref', a)), [
    ['1', '0', '-1'],
    ['0', '1', '2'],
    ['0', '0', '0'],
  ])
  assert.deepEqual(cells(calculate('rankNullity', a)), [['2', '1']])
  assert.deepEqual(cells(calculate('characteristic', matrix([0, -1], [1, 0]))), [['1', '0', '1']])
})

test('basis coordinates, Gram–Schmidt and least squares use exact row operations', () => {
  assert.deepEqual(cells(calculate('changeBasis', matrix([1, 1], [0, 1]), vector(5, 3))), [
    ['2'],
    ['3'],
  ])
  assert.deepEqual(cells(calculate('gramSchmidt', matrix([1, 1], [1, 0]))), [
    ['1', '1/2'],
    ['1', '-1/2'],
  ])
  assert.deepEqual(cells(calculate('gramSchmidt', matrix([1, 2], [1, 2]))), [['1'], ['1']])
  assert.deepEqual(
    cells(calculate('leastSquares', matrix([1, 0], [1, 1], [1, 2]), vector(1, 2, 2))),
    [['7/6'], ['1/2']],
  )
  assert.throws(() => calculate('leastSquares', matrix([1, 2], [2, 4]), vector(1, 2)), /no unique/)
})

test('equations accept named variables and inline scalars while formula operands enforce their types', () => {
  const objects = [
    { id: 's', name: 's', kind: 'scalar', cells: [['1/3']] },
    {
      id: 'A',
      name: 'A',
      kind: 'matrix',
      cells: [
        ['1', '0'],
        ['0', '1'],
      ],
    },
    { id: 'v', name: 'v', kind: 'vector', cells: [['1'], ['2']] },
  ]
  const result = evaluate(objects, [
    { name: 't', op: 'scale', a: '3 × s', b: 'v' },
    { name: 'w', op: 'multiply', a: 'A', b: 't', formulaId: 'transform' },
    { name: 'B', op: 'multiply', a: 'A', b: 'w', formulaId: 'composition' },
  ])
  assert.deepEqual(
    result.values.get('w').cells.map((row) => row.map(String)),
    [['1'], ['2']],
  )
  assert.match(result.errors.get('B'), /matrix/)
  assert.equal(new Set(formulas.map((formula) => formula.id)).size, formulas.length)
})

test('rotation interpolation preserves length and orbit at half turns', () => {
  const columns = [
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, 1],
  ]
  const forward = rotationForBasis(columns, true)
  const backward = rotationForBasis(columns, false)
  const mid = rotateBetween([2, 0, 1], [-2, 0, 1], forward, 0.5)
  const rewind = rotateBetween([-2, 0, 1], [2, 0, 1], backward, 0.5)
  assert.ok(Math.abs(mid[0]) < 1e-9)
  assert.deepEqual(mid.map(Math.round), [0, 2, 1])
  assert.deepEqual(
    rewind.map((value) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value))),
    [0, 2, 1],
  )
  assert.equal(
    rotationForBasis(
      [
        [-1, 0],
        [0, 1],
      ],
      true,
    ),
    undefined,
  )
})
