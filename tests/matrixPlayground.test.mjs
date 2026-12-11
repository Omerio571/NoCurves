import assert from 'node:assert/strict'
import test from 'node:test'
import { playgroundMatrix, playgroundScene, playgroundVector } from '../src/matrixPlayground.ts'
import { applyDraggedCoordinates } from '../src/coordinateSnap.ts'

test('playground drag updates the exact image while retaining matrix fractions', () => {
  const matrix = playgroundMatrix('Stretch')
  const vector = applyDraggedCoordinates(playgroundVector(), [3, -3])
  const result = playgroundScene(matrix, vector)
  assert.deepEqual(result.image.cells.flat().map(String), ['6', '-3/2'])
  assert.equal(String(result.signedArea), '1')
  assert.deepEqual(result.plots.find(({ name }) => name === 'Av').coords, [6, -1.5])
  assert.deepEqual(result.plots.find(({ name }) => name === 'v').coords, [3, -3])
})

test('playground distinguishes a singular image line from a zero matrix', () => {
  const matrix = playgroundMatrix('Collapse to a line')
  const result = playgroundScene(matrix, playgroundVector())
  assert.equal(String(result.signedArea), '0')
  assert.equal(result.plots.find(({ name }) => name === 'Image line').fit, false)
  matrix.cells = [
    ['0', '0'],
    ['0', '0'],
  ]
  const zero = playgroundScene(matrix, playgroundVector())
  assert.deepEqual(zero.plots.find(({ name }) => name === 'Image point').coords, [0, 0])
})

test('an unfinished input leaves a valid matrix grid available', () => {
  const vector = playgroundVector()
  vector.cells[0][0] = '-'
  const result = playgroundScene(playgroundMatrix('Shear'), vector)
  assert.ok(result.errors.has(vector.id))
  assert.equal(result.image, undefined)
  assert.equal(result.plots.filter(({ role }) => role === 'grid').length, 2)
})
