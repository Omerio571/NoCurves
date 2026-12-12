import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluate } from '../src/math.ts'
import {
  copyWorkspaceObject,
  equationOperationChoices,
  reorderItems,
} from '../src/workspaceEditing.ts'

test('duplicates use the next unused letter across objects and equations', () => {
  const source = { id: 'a', name: 'A', kind: 'matrix', cells: [['1']] }
  const workspace = {
    objects: [source, { ...source, id: 'b', name: 'B' }],
    equations: [{ name: 'C' }],
  }
  const [, copy] = copyWorkspaceObject(workspace, 'a', 'copy')
  assert.equal(copy.name, 'D')
  assert.deepEqual(copy.cells, source.cells)
  assert.notEqual(copy.cells[0], source.cells[0])
})

const objects = [
  { id: 'a', name: 'a', kind: 'vector', cells: [['2'], ['3']] },
  { id: 'b', name: 'b', kind: 'vector', cells: [['1'], ['2']] },
  {
    id: 'm',
    name: 'M',
    kind: 'matrix',
    cells: [
      ['1', '0'],
      ['0', '1'],
    ],
  },
]
const add = { name: 'w', op: 'add', a: 'a', b: 'b', formulaId: 'vector-addition' }

test('operation switching keeps compatible operands and requires a scalar for scaling', () => {
  const values = evaluate(objects, [add]).values
  const choices = equationOperationChoices(
    add,
    values,
    objects.map((item) => item.name),
  )
  const pick = (op) => choices.find((item) => item.equation.op === op)?.equation
  const subtraction = pick('subtract')
  assert.equal(subtraction.formulaId, undefined)
  assert.deepEqual(evaluate(objects, [subtraction]).values.get('w').cells.flat().map(String), [
    '1',
    '1',
  ])
  assert.ok(pick('dot'))
  assert.ok(pick('hadamard'))
  assert.equal(pick('cross'), undefined)
  for (const operation of ['scale', 'multiply']) {
    const updated = pick(operation)
    assert.equal(updated.a, '1')
    assert.equal(updated.b, 'a')
    assert.deepEqual(evaluate(objects, [updated]).values.get('w').cells.flat().map(String), [
      '2',
      '3',
    ])
    assert.ok(
      equationOperationChoices(updated, values, ['a', 'b']).some(
        (item) => item.equation.op === 'add',
      ),
    )
  }
})

test('reordering objects and dependent equations preserves names and exact results', () => {
  const dependent = { name: 'r', op: 'multiply', a: 'M', b: 'w' }
  const equations = [add, dependent]
  const changed = reorderItems(equations, 1, 0)
  assert.deepEqual(
    changed.map((item) => item.name),
    ['r', 'w'],
  )
  assert.equal(equations[0], add)
  assert.equal(reorderItems(equations, 0, -1), equations)
  const result = evaluate(reorderItems(objects, 2, 0), changed)
  assert.equal(result.errors.size, 0)
  assert.deepEqual(result.values.get('r').cells.flat().map(String), ['3', '5'])
})
