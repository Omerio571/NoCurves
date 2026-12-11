import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, calculate, operations, parseCell } from '../src/math.ts'
import { makeGraphScene } from '../src/graphScene.ts'
import { constructionMethods, constructionSteps } from '../src/vectorConstruction.ts'
import { difficulties, officialDistribution } from '../src/homework/difficulty.ts'
import { sectionCompletion } from '../src/homework/completion.ts'
import { vectorAdditionQuestions } from '../src/homework/vectorAddition.ts'
import { grade } from '../src/homework/validation.ts'
import { formulaExample } from '../src/formulaExplanations.ts'
import { formulas } from '../src/formulas.ts'

const vector = (name, ...entries) => ({
  id: name,
  name,
  kind: 'vector',
  cells: entries.map((entry) => [String(entry)]),
})
const asValue = (kind, rows) => ({
  kind,
  cells: rows.map((row) => row.map((entry) => parseCell(String(entry)))),
})

test('instructional overlays retain original coordinates while ordinary exploration stays unfaded', () => {
  const objects = [vector('u', 3, 2), vector('v', 1, 3)]
  const equation = { name: 'w', op: 'add', a: 'u', b: 'v' }
  const { values, calculations } = evaluate(objects, [equation])
  const steps = constructionSteps(equation, calculations.get('w'), 'components')
  for (const step of steps.slice(1)) {
    const scene = makeGraphScene(objects, values, equation, step, 'components', true)
    assert.deepEqual(
      scene.plots.filter((plot) => plot.reference).map((plot) => plot.coords),
      [
        [3, 2],
        [1, 3],
      ],
    )
    assert.ok(scene.motion.some((plot) => !plot.reference))
  }
  const normal = makeGraphScene(objects, values, equation, steps.at(-1), 'components')
  assert.ok(normal.plots.every((plot) => !plot.reference))
})

test('transformations, projections and determinant scenes preserve their reference geometry', () => {
  const objects = [
    vector('u', 3, 2),
    vector('v', 1, 0),
    {
      id: 'A',
      name: 'A',
      kind: 'matrix',
      cells: [
        ['2', '0'],
        ['0', '1'],
      ],
    },
  ]
  const equations = [
    { name: 'w', op: 'multiply', a: 'A', b: 'u' },
    { name: 'p', op: 'project', a: 'u', b: 'v' },
    { name: 'd', op: 'determinant', a: 'A', b: '' },
  ]
  const { values, calculations } = evaluate(objects, equations)
  const scene = (index, step) =>
    makeGraphScene(
      objects,
      values,
      equations[index],
      calculations.get(equations[index].name).steps.at(step),
      'components',
      true,
    )
  assert.deepEqual(scene(0, -1).motion.find((plot) => plot.name === 'Original e₁').coords, [1, 0])
  assert.equal(scene(0, -1).plots.find((plot) => plot.name === 'w').reference, undefined)
  assert.equal(
    scene(1, -1).motion.find((plot) => plot.name === '$projection-direction').reference,
    true,
  )
  assert.equal(scene(2, 0).areaReference, true)
  assert.equal(scene(2, 0).area, false)
  assert.equal(scene(2, -1).area, true)
})

test('every construction restores its own graph for the worked addition example', () => {
  const objects = [vector('u', 3, 2), vector('v', 1, 3)]
  const equation = { name: 'w', op: 'add', a: 'u', b: 'v' }
  const result = evaluate(objects, [equation])
  const calculation = result.calculations.get('w')
  const sequences = constructionMethods.map(([method]) =>
    constructionSteps(equation, calculation, method),
  )
  assert.deepEqual(
    sequences.map((steps) => steps.length),
    [5, 3, 3],
  )
  const frames = sequences[0].map((step) =>
    makeGraphScene(objects, result.values, equation, step, 'components'),
  )
  assert.deepEqual(
    frames[0].plots.map((plot) => plot.coords),
    [
      [3, 2],
      [1, 3],
    ],
  )
  assert.deepEqual(frames[1].motion.find((plot) => plot.name === 'u y').start, [3, 0])
  assert.match(sequences[0][2].formula, /3.*1.*4/)
  assert.deepEqual(frames[2].motion.find((plot) => plot.name === 'v x').start, [3, 0])
  assert.deepEqual(frames[2].motion.find((plot) => plot.name === 'v x').coords, [4, 0])
  assert.deepEqual(frames[3].motion.find((plot) => plot.name === 'v y').start, [0, 2])
  assert.deepEqual(frames[3].motion.find((plot) => plot.name === 'v y').coords, [0, 5])
  assert.deepEqual(frames[4].plots.find((plot) => plot.name === 'w').coords, [4, 5])
  for (const [i, method] of ['triangle', 'parallelogram'].entries()) {
    const steps = sequences[i + 1]
    const scene = makeGraphScene(objects, result.values, equation, steps[1], method)
    assert.equal(
      scene.motion.some((plot) => plot.name === '$parallelogram'),
      method === 'parallelogram',
    )
    assert.deepEqual(scene.motion.find((plot) => plot.name === '$translate').coords, [4, 5])
    assert.deepEqual(
      makeGraphScene(objects, result.values, equation, steps[0], method).motion.map(
        (plot) => plot.name,
      ),
      ['u', 'v'],
    )
  }
})

test('three-dimensional subtraction keeps zeros and negative axes synchronized', () => {
  const given = [vector('u', 0, 2, -2), vector('v', 1, 2, 3)]
  const equation = { name: 'w', op: 'subtract', a: 'u', b: 'v' }
  const result = evaluate(given, [equation])
  const steps = constructionSteps(equation, result.calculations.get('w'), 'components')
  assert.deepEqual(
    steps.filter((step) => step.visual?.kind === 'component').map((step) => step.visual.axis),
    [0, 1, 2],
  )
  const frame = makeGraphScene(given, result.values, equation, steps[4], 'components')
  assert.deepEqual(frame.motion.find((plot) => plot.name === '−v z').coords, [0, 0, -5])
  assert.equal(frame.dimension, 3)
})

test('weighted inner product computes exact values and rejects invalid metrics', () => {
  const u = asValue('vector', [[1], [2]]),
    v = asValue('vector', [[3], [4]])
  const weights = asValue('matrix', [
    [2, 1],
    [1, 2],
  ])
  const result = calculate('weightedDot', u, v, weights)
  assert.equal(String(result.value.cells[0][0]), '32')
  assert.ok(result.steps.some((step) => step.arrows?.some((arrow) => arrow.label === 'Wv')))
  assert.throws(
    () =>
      calculate(
        'weightedDot',
        u,
        v,
        asValue('matrix', [
          [2, 2],
          [1, 2],
        ]),
      ),
    /symmetric/,
  )
  assert.throws(
    () =>
      calculate(
        'weightedDot',
        u,
        v,
        asValue('matrix', [
          [1, 2],
          [2, 1],
        ]),
      ),
    /positive-definite/,
  )
})

test('official distribution and mastery track the optional challenge separately', () => {
  const types = ['Written', 'Multiple choice', 'True or false']
  assert.deepEqual(
    difficulties.map((difficulty) =>
      types.map(
        (type) =>
          vectorAdditionQuestions.filter((q) => q.type === type && q.difficulty === difficulty)
            .length,
      ),
    ),
    officialDistribution,
  )
  const challenge = vectorAdditionQuestions.find((q) => q.difficulty === 'Deadly')
  assert.ok(challenge.progressiveHints.length >= 3)
  assert.deepEqual(sectionCompletion(vectorAdditionQuestions).state, 'Not Started')
  const shelf = { questions: [], progress: {}, challenges: { [challenge.id]: true } }
  assert.equal(sectionCompletion(vectorAdditionQuestions, shelf).percent, 0)
  assert.equal(sectionCompletion(vectorAdditionQuestions, shelf).state, 'In Progress')
  const allRegular = Object.fromEntries(
    vectorAdditionQuestions.filter((q) => q !== challenge).map((q) => [q.id, 'complete']),
  )
  assert.equal(
    sectionCompletion(vectorAdditionQuestions, { ...shelf, progress: allRegular }).state,
    'Mastered',
  )
  assert.equal(
    sectionCompletion(vectorAdditionQuestions, { questions: [], progress: allRegular }).state,
    'Completed',
  )
  assert.equal(
    sectionCompletion(vectorAdditionQuestions, { questions: [], progress: allRegular }).percent,
    100,
  )
})

test('every formula and operation explanation calculates in an isolated example', () => {
  for (const id of [
    ...formulas.map(({ id }) => id),
    ...operations.map(({ id }) => 'operation:' + id),
  ]) {
    const { workspace, note } = formulaExample(id)
    assert.ok(note.reason && note.symbols)
    const result = evaluate(workspace.objects, workspace.equations)
    assert.equal(result.errors.size, 0, id + ' ' + [...result.errors.values()])
    assert.ok(result.values.has('r'), id)
    const step = result.calculations.get('r').steps.at(-1)
    assert.equal(step.stage, 'result', id)
  }
})

test('editing a worked example never mutates a fresh explanation', () => {
  const edited = formulaExample('addition').workspace
  edited.objects[0].cells[0][0] = '99'
  edited.equations[0].name = 'edited'
  const fresh = formulaExample('addition').workspace
  assert.equal(fresh.objects[0].cells[0][0], '3')
  assert.equal(fresh.equations[0].name, 'r')
})

test('an example question accepts distinct nonzero perpendicular vectors', () => {
  const question = {
    ...vectorAdditionQuestions[0],
    expected: undefined,
    orthogonalTo: 'u',
    givens: [vector('u', 2, 1)],
  }
  assert.equal(grade(question, [['1'], ['-2']]), 'correct')
  assert.equal(grade(question, [['-3'], ['6']]), 'correct')
  assert.equal(grade(question, [['0'], ['0']]), 'incorrect')
  assert.equal(grade(question, [['1'], ['2']]), 'incorrect')
})
