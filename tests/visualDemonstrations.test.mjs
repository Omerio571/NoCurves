import assert from 'node:assert/strict'
import test from 'node:test'
import { demonstrationPlots, visualDemonstrations } from '../src/visualDemonstrations.ts'
import { coordinateDemonstrations } from '../src/coordinateDemonstrations.ts'

test('composition moves grid columns and the sample vector in the selected order', () => {
  const frames = visualDemonstrations[1].frames
  const coordinates = (frame, name) =>
    demonstrationPlots(frame).find((item) => item.name === name).coords
  assert.deepEqual(coordinates(frames[1], 'v'), [3, 2])
  assert.deepEqual(coordinates(frames[2], 'v'), [6, 2])
  assert.deepEqual(coordinates(frames[3], 'v'), [2, 2])
  assert.deepEqual(coordinates(frames[2], '$grid1'), [4, 1])
})

test('the determinant example shows stretch, orientation reversal, and collapse', () => {
  const frames = visualDemonstrations[2].frames
  assert.deepEqual(
    frames.map(({ formula }) => formula.split(' = ')[1]),
    ['1', '2', '-2', '0'],
  )
  assert.ok(frames.every(({ area }) => area))
  assert.ok(
    demonstrationPlots(frames.at(-1))
      .filter(({ role }) => role === 'grid')
      .every(({ coords }) => coords[1] === 0),
  )
})

test('shear shows a mapped grid line and the two contributions to the result', () => {
  const frames = visualDemonstrations[0].frames
  const line = demonstrationPlots(frames[3]).find(({ name }) => name === 'Image of x = 1')
  assert.deepEqual(
    [line.start, line.coords],
    [
      [1, 0],
      [5, 2],
    ],
  )
  const result = demonstrationPlots(frames.at(-1))
  const backwardOnly = demonstrationPlots(frames.at(-2))
  const backward = backwardOnly.find(({ name }) => name === '−Ae₁')
  const second = result.find(({ name }) => name === '2Ae₂')
  assert.deepEqual(backward.start, [0, 0])
  assert.deepEqual(backward.coords, [-1, 0])
  assert.equal(
    backwardOnly.some(({ name }) => name === '2Ae₂'),
    false,
  )
  assert.deepEqual(second.start, backward.coords)
  assert.deepEqual(
    result.filter(({ role }) => role === 'checkpoint').map(({ coords }) => coords),
    [backward.start, second.start],
  )
  assert.deepEqual(second.coords, result.find(({ name }) => name === 'v').coords)
})

test('rotation, uneven scaling, and reflection map both the grid and sample vector', () => {
  const samples = [
    {
      columns: [
        [0, 1],
        [-1, 0],
      ],
      vector: [-2, -1],
    },
    {
      columns: [
        [2, 0],
        [0, 0.5],
      ],
      vector: [-2, 1],
    },
    {
      columns: [
        [-1, 0],
        [0, 1],
      ],
      vector: [1, 2],
    },
  ]
  for (const [i, sample] of samples.entries()) {
    const plots = demonstrationPlots(visualDemonstrations[i + 3].frames.at(-1))
    assert.deepEqual(
      plots.filter(({ role }) => role === 'grid').map(({ coords }) => coords),
      sample.columns,
    )
    assert.deepEqual(plots.find(({ name }) => name === 'v').coords, sample.vector)
    assert.deepEqual(plots.find(({ name }) => name === 'Original v').coords, [-1, 2])
  }
})

test('projection draws a perpendicular residual from the projected point', () => {
  const result = demonstrationPlots(coordinateDemonstrations[0].frames.at(-1))
  const projection = result.find(({ name }) => name === 'Projection')
  const residual = result.find(({ name }) => name === 'Perpendicular residual')
  assert.deepEqual(projection.coords, [2, 2])
  assert.deepEqual(residual.start, projection.coords)
  const displacement = residual.coords.map((value, i) => value - residual.start[i])
  assert.equal(displacement[0] + displacement[1], 0)
})

test('the eigenvector stays on its line while the comparison vector turns', () => {
  const result = demonstrationPlots(coordinateDemonstrations[1].frames.at(-1))
  assert.deepEqual(result.find(({ name }) => name === 'u').coords, [2, 0])
  assert.deepEqual(result.find(({ name }) => name === 'w').coords, [2, 2])
})

test('changing basis keeps the endpoint fixed and joins both new basis contributions', () => {
  const frames = coordinateDemonstrations[2].frames
  for (const frame of frames)
    assert.deepEqual(demonstrationPlots(frame).find(({ name }) => name === 'v').coords, [3, 1])
  const result = demonstrationPlots(frames.at(-1))
  assert.deepEqual(
    result.find(({ name }) => name === '2b₁').coords,
    result.find(({ name }) => name === '1b₂').start,
  )
})
