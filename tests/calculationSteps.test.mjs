import assert from 'node:assert/strict'
import test from 'node:test'
import {
  decimalResult,
  equationSequence,
  equationSteps,
  prepareCalculation,
} from '../src/calculationSteps.ts'
import { makeGraphScene } from '../src/graphScene.ts'
import { formulaLines } from '../src/formulaLines.ts'
import { evaluate } from '../src/math.ts'

const u = { id: 'u', name: 'u', kind: 'vector', cells: [['-3'], ['2']] }
const A = {
  id: 'A',
  name: 'A',
  kind: 'matrix',
  cells: [
    ['2', '0'],
    ['0', '3'],
  ],
}
const r = { name: 'r', op: 'weightedDot', a: 'u', b: 'u', c: 'A' }
const w = { name: 'w', op: 'squareRoot', a: 'r', b: '' }

test('long equality chains split at top-level equals without splitting grouped terms', () => {
  assert.deepEqual(formulaLines('x = 2 + 3 = 5'), ['x = 2 + 3 = 5'])
  assert.deepEqual(formulaLines('r = ((−12) × 7 + 13 × (−4)) ÷ (2 + 1) = −136 / 3'), [
    'r = ((−12) × 7 + 13 × (−4)) ÷ (2 + 1)',
    '= −136 / 3',
  ])
  assert.deepEqual(formulaLines('f(assumption = 20) + 300 + 400 + 500 + 600 = 1820 = 1820'), [
    'f(assumption = 20) + 300 + 400 + 500 + 600',
    '= 1820',
    '= 1820',
  ])
})

test('a hidden equation keeps its output available to dependent calculations', () => {
  const hidden = { ...r, hidden: true }
  const result = evaluate([u, A], [hidden, w])
  const hiddenStep = equationSteps(hidden, result.calculations.get('r'), 'components').at(-1)
  const original = makeGraphScene([u, A], result.values, hidden, hiddenStep, 'components', true)
  assert.ok(original.plots.some(({ name }) => name === 'u'))
  assert.ok(!original.motion.some(({ name }) => name === 'r' || name === 'Wv'))
  const nextStep = equationSteps(w, result.calculations.get('w'), 'components').at(-1)
  const dependent = makeGraphScene(
    [u, A],
    result.values,
    w,
    nextStep,
    'components',
    true,
    new Set(['r']),
  )
  assert.ok(!dependent.plots.some(({ name }) => name === 'r'))
  assert.ok(dependent.plots.some(({ name }) => name === 'w'))
  assert.equal(result.values.get('w').exact.radicand.toString(), '30')
  const prepare = (equations, selected, scope) =>
    prepareCalculation(equations, result, selected, 'components', scope).timeline
  assert.equal(prepare([hidden, w], 'r', 'equation').length, 0)
  for (const scope of ['dependencies', 'all']) {
    const timeline = prepare([hidden, w], 'w', scope)
    assert.ok(timeline.length > 0 && timeline.every(({ equation }) => equation.name === 'w'))
  }
  assert.equal(prepare([r, w], 'r', 'equation').at(-1).step.stage, 'result')
})

test('hiding inputs removes their geometry without removing them from calculations', () => {
  const objects = [
    { ...u, hidden: true },
    { ...A, hidden: true },
    { id: 's', name: 's', kind: 'scalar', cells: [['2']], hidden: true },
  ]
  const result = evaluate(objects, [r])
  assert.equal(result.values.get('r').cells[0][0].toString(), '30')
  const step = equationSteps(r, result.calculations.get('r'), 'components').at(-1)
  const hidden = makeGraphScene(objects, result.values, r, step, 'components', true)
  assert.deepEqual(
    hidden.plots.map(({ name }) => name),
    ['r'],
  )
  const shown = makeGraphScene(
    objects.map((object) => ({ ...object, hidden: false })),
    result.values,
    r,
    step,
    'components',
    true,
  )
  assert.ok(['u', 'A e₁', 's', 'r'].every((name) => shown.plots.some((plot) => plot.name === name)))
})

test('weighted inner-product steps lead to exact √30 in dependency order', () => {
  const equations = [w, r]
  const result = evaluate([u, A], equations)
  assert.equal(result.errors.size, 0)
  const order = (scope) =>
    equationSequence(equations, result.dependencies, w, scope).map(({ name }) => name)
  assert.deepEqual(order('equation'), ['w'])
  assert.deepEqual(order('dependencies'), ['r', 'w'])
  assert.deepEqual(order('all'), ['r', 'w'])
  const weighted = equationSteps(r, result.calculations.get('r'), 'components')
  assert.equal(weighted[0].formula, 'r = uᵀ · A · u')
  assert.equal(weighted[1].formula, 'r = (-3, 2)ᵀ · [2, 0; 0, 3] · (-3, 2)')
  const mapped = weighted.find((step) => step.formula === 'Wv = (-6, 6)')
  const weightingStart = weighted.find((step) => step.text.startsWith('Multiply the second vector'))
  const weightingScene = makeGraphScene(
    [u, A],
    result.values,
    r,
    weightingStart,
    'components',
    true,
  )
  assert.deepEqual(weightingScene.motion.find(({ name }) => name === 'W column 2').coords, [0, 3])
  assert.deepEqual(weightingScene.motion.find(({ name }) => name === 'Input v').coords, [-3, 2])
  const rowPair = weighted.find((step) => step.text.startsWith('Pair each row'))
  const pairScene = makeGraphScene([u, A], result.values, r, rowPair, 'components', true)
  assert.deepEqual(pairScene.motion.find(({ name }) => name === 'Left row 1').coords, [2, 0])
  assert.deepEqual(pairScene.motion.find(({ name }) => name === 'Right column 1').coords, [-3, 2])
  const dotProduct = weighted.find((step) => step.phase === 'Take the dot product')
  assert.deepEqual(dotProduct.arrows.find(({ label }) => label === 'Wv').end.map(String), [
    '-6',
    '6',
  ])
  const scene = makeGraphScene([u, A], result.values, r, mapped, 'components', true)
  assert.deepEqual(scene.motion.find((plot) => plot.name === 'Wv').coords, [-6, 6])
  assert.equal(scene.motion.find((plot) => plot.name === 'u').reference, true)
  assert.ok(weighted.some((step) => step.formula?.includes('18 + 12 = 30')))
  assert.ok(weighted.some((step) => step.operandFocus?.some((focus) => focus.operand === 2)))
  assert.equal(result.values.get('r').cells[0][0].toString(), '30')
  const root = result.values.get('w')
  assert.equal(root.exact.radicand.toString(), '30')
  assert.equal(decimalResult(root), '5.477')
})

test('Gram–Schmidt shows the exact projection, then draws the residual from tip to tip', () => {
  const matrix = {
    ...A,
    cells: [
      ['1', '1'],
      ['1', '0'],
    ],
  }
  const equation = { name: 'q', op: 'gramSchmidt', a: 'A', b: '' }
  const result = evaluate([matrix], [equation])
  const steps = equationSteps(equation, result.calculations.get('q'), 'components')
  const projection = steps.find((step) => step.formula?.startsWith('Projection ='))
  assert.match(projection.rule, /r · q1/)
  assert.deepEqual(
    projection.cells.map(([value]) => String(value)),
    ['1/2', '1/2'],
  )
  const subtraction = steps.find((step) => step.text.startsWith('Subtract the projection'))
  assert.deepEqual(
    subtraction.cells.map(([value]) => String(value)),
    ['1/2', '-1/2'],
  )
  const scene = makeGraphScene([matrix], result.values, equation, subtraction, 'components', true)
  const remainder = scene.motion.find(({ name }) => name === 'Perpendicular remainder')
  assert.deepEqual(remainder.start, [0.5, 0.5])
  assert.deepEqual(remainder.coords, [1, 0])
  assert.ok(scene.motion.some(({ name, reference }) => name.startsWith('A ') && reference))
  assert.deepEqual(
    result.values.get('q').cells.map((row) => row.map(String)),
    [
      ['1', '1/2'],
      ['1', '-1/2'],
    ],
  )
})

test('row reduction pairs each symbolic move with exact substituted arithmetic', () => {
  const matrix = {
    ...A,
    cells: [
      ['2', '5'],
      ['3', '1'],
    ],
  }
  const equation = { name: 'w', op: 'ref', a: 'A', b: '' }
  const result = evaluate([matrix], [equation])
  const steps = equationSteps(equation, result.calculations.get('w'), 'components')
  const elimination = steps.find((step) => step.rule === 'R2 ← R2 − factor × R1')
  assert.match(elimination.substitution, /factor = 3 ÷ \(1\) = 3/)
  assert.match(elimination.substitution, /\(3, 1\) − \(3\) × \(1, 5\/2\) = \(0, -13\/2\)/)
  assert.deepEqual(elimination.active, [1])
})

test('playback finds transitive dependencies through object cells without replaying unrelated equations', () => {
  const cell = { id: 's', name: 's', kind: 'scalar', cells: [['r / 2']] }
  const resultEquation = { name: 'p', op: 'expression', a: 'sqrt(s) + r', b: '' }
  const input = [resultEquation, w, r]
  const evaluation = evaluate([cell, u, A], input)
  assert.deepEqual(
    equationSequence(input, evaluation.dependencies, resultEquation, 'dependencies').map(
      (item) => item.name,
    ),
    ['r', 'p'],
  )
  assert.deepEqual(
    equationSequence(input, evaluation.dependencies, resultEquation, 'all').map(
      (item) => item.name,
    ),
    ['r', 'p', 'w'],
  )
})

test('3D determinant playback draws the reference cube and mapped volume', () => {
  const basis = {
    id: 'B',
    name: 'B',
    kind: 'matrix',
    cells: [
      ['-2', '0', '0'],
      ['0', '3', '0'],
      ['0', '0', '1'],
    ],
  }
  const equation = { name: 'd', op: 'determinant', a: 'B', b: '' }
  const result = evaluate([basis], [equation])
  const step = equationSteps(equation, result.calculations.get('d'), 'components').at(-1)
  assert.match(step.text, /volume.*reversal of orientation/)
  const scene = makeGraphScene([basis], result.values, equation, step, 'components', true)
  assert.equal(scene.dimension, 3)
  assert.equal(scene.motion.filter((item) => item.name.startsWith('$mapped-volume')).length, 12)
  assert.equal(
    scene.motion.filter((item) => item.name.startsWith('$unit-volume') && item.reference).length,
    12,
  )
})

test('rectangular transpose graphs the original columns and the transposed columns', () => {
  const matrix = {
    id: 'M',
    name: 'M',
    kind: 'matrix',
    cells: [
      ['1', '-2', '0'],
      ['3', '4', '5'],
    ],
  }
  const equation = { name: 'T', op: 'transpose', a: 'M', b: '' }
  const { values, calculations } = evaluate([matrix], [equation])
  const steps = equationSteps(equation, calculations.get('T'), 'components')
  const input = makeGraphScene([matrix], values, equation, steps[0], 'components', true)
  assert.deepEqual(
    input.plots.filter(({ role }) => !role).map(({ coords }) => coords),
    [
      [1, 3],
      [-2, 4],
      [0, 5],
    ],
  )
  const result = makeGraphScene([matrix], values, equation, steps.at(-1), 'components', true)
  assert.equal(result.dimension, 3)
  assert.equal(result.plots.filter(({ reference, role }) => reference && !role).length, 3)
  assert.deepEqual(
    result.fit
      .filter(({ name, role }) => !role && name.startsWith('T e'))
      .map(({ coords }) => coords),
    [
      [1, -2, 0],
      [3, 4, 5],
    ],
  )
})
