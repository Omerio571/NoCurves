import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultDragPrecision, readDragPrecision } from '../src/config/dragPrecision.ts'
import {
  applyDraggedCoordinates,
  changedDragCoordinates,
  snapCoordinate,
} from '../src/coordinateSnap.ts'
import { evaluate } from '../src/evaluation.ts'

test('integer is the default and every drag precision snaps each coordinate independently', () => {
  assert.equal(defaultDragPrecision, 0)
  assert.equal(readDragPrecision(undefined), 0)
  assert.equal(readDragPrecision(4), 0)
  const expected = [
    [3, 4],
    [2.7, 4.1],
    [2.75, 4.13],
    [2.748, 4.126],
  ]
  for (const [precision, coordinates] of expected.entries()) {
    const selected = readDragPrecision(String(precision))
    assert.deepEqual(changedDragCoordinates([0, 0], [2.748, 4.126], selected, [0, 0]), coordinates)
    assert.deepEqual(
      changedDragCoordinates([0, 0], [-2.748, -4.126], selected, [0, 0]),
      coordinates.map((value) => -value),
    )
  }
})

test('half steps round away from zero and values on either side keep their nearest increment', () => {
  const boundaries = [
    [0, 2.5, 3, 2],
    [1, 2.75, 2.8, 2.7],
    [2, 1.005, 1.01, 1],
    [3, 0.0005, 0.001, 0],
  ]
  for (const [places, mid, upper, lower] of boundaries) {
    assert.equal(snapCoordinate(mid, places), upper)
    assert.equal(snapCoordinate(-mid, places), -upper)
    assert.equal(snapCoordinate(mid + 1e-9, places), upper)
    assert.equal(snapCoordinate(mid - 1e-9, places), lower)
    assert.equal(snapCoordinate(-mid + 1e-9, places), lower === 0 ? 0 : -lower)
    assert.equal(snapCoordinate(-0, places), 0)
  }
})

test('drag edits update dependencies while preserving typed fractions and symbolic axes', () => {
  const s = { id: 's', name: 's', kind: 'scalar', cells: [['1/3']] }
  const v = { id: 'v', name: 'v', kind: 'vector', cells: [['1/3'], ['2 × s'], ['-1/7']] }
  const equations = [
    { name: 'w', op: 'multiply', a: '3', b: 'v' },
    { name: 'r', op: 'add', a: 'w', b: 'v' },
  ]
  const original = [1 / 3, 2 / 3, -1 / 7]
  const changes = changedDragCoordinates(original, [0.7, 1e-13], 0, original)
  assert.deepEqual(changes, [1, undefined, undefined])
  const dragged = applyDraggedCoordinates(v, changes)
  assert.deepEqual(dragged.cells, [['1'], ['2 × s'], ['-1/7']])
  assert.deepEqual(v.cells, [['1/3'], ['2 × s'], ['-1/7']])
  const read = (entry, name) =>
    evaluate([s, entry], equations)
      .values.get(name)
      .cells.map(([value]) => String(value))
  assert.deepEqual(read(v, 'r'), ['4/3', '8/3', '-4/7'])
  assert.deepEqual(read(dragged, 'r'), ['4', '8/3', '-4/7'])
  const zOnly = changedDragCoordinates(original, [0, 0, 0.269], 3, original)
  assert.deepEqual(applyDraggedCoordinates(v, zOnly).cells, [['1/3'], ['2 × s'], ['0.126']])
  assert.equal(applyDraggedCoordinates(v, [undefined, undefined]), v)
  assert.deepEqual(changedDragCoordinates([0], [0.1], 0, [0]), [undefined])
})
