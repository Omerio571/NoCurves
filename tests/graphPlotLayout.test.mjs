import assert from 'node:assert/strict'
import test from 'node:test'
import { layoutGraphPlots } from '../src/graphPlotLayout.ts'

const project = ([x = 0, y = 0]) => [300 + 40 * x, 200 - 40 * y]
const vector = (name, coords, reference = false) => ({ name, coords, reference, color: '#315eae' })

test('vectors sharing a shaft are layered with a wider, lighter outer arrow', () => {
  for (const longer of [
    [3, 0],
    [2, 0],
  ]) {
    const [outer, inner] = layoutGraphPlots(
      [vector('Short', [2, 0]), vector('Long', longer)],
      project,
      false,
    )
    assert.equal(outer.plot.name, 'Long')
    assert.ok(outer.width > inner.width)
    assert.match(outer.color, /color-mix/)
    assert.equal(inner.color, '#315eae')
  }
})

test('coincident labels get separate positions and reference labels can be hidden', () => {
  const plots = [
    vector('First', [2, 1]),
    vector('Second', [2, 1]),
    vector('Original', [2, 1], true),
  ]
  const result = layoutGraphPlots(plots, project, true)
  assert.equal(result[0].plot.name, 'Original')
  assert.equal(result[0].label, undefined)
  assert.ok(result[1].label && result[2].label)
  assert.notDeepEqual(result[1].label, result[2].label)
})

test('opposite directions retain the standard arrow width and color', () => {
  const result = layoutGraphPlots(
    [vector('Left', [-2, 0]), vector('Right', [2, 0])],
    project,
    false,
  )
  assert.equal(result[0].width, result[1].width)
  assert.equal(result[0].color, result[1].color)
})
