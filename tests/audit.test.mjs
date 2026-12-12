import assert from 'node:assert/strict'
import test from 'node:test'
import { calculate, evaluate, operations, parseCell } from '../src/math.ts'
import { formulas } from '../src/formulas.ts'
import { formulaExample } from '../src/formulaExplanations.ts'
import { equationSteps } from '../src/calculationSteps.ts'
import { makeGraphScene } from '../src/graphScene.ts'
import { matrixOutline } from '../src/matrixScene.ts'

const vector = (...values) => ({
  kind: 'vector',
  cells: values.map((value) => [parseCell(String(value))]),
})
const matrix = (...rows) => ({
  kind: 'matrix',
  cells: rows.map((row) => row.map((value) => parseCell(String(value)))),
})
const scalar = (value) => ({ kind: 'scalar', cells: [[parseCell(String(value))]] })
const cells = (value) => value.cells.map((row) => row.map(String))
const output = (op, a, b) => cells(calculate(op, a, b).value)
const dimensions = [1, 2, 3]

test('a general variable stays symbolic until a value is supplied', () => {
  const variable = { id: 'lambda', kind: 'scalar', preset: 'variable', name: 'λ', cells: [['']] }
  const equation = { name: 'w', op: 'expression', a: '2λ + 1', b: '' }
  const symbolic = evaluate([variable], [equation])
  assert.equal(symbolic.errors.size, 0)
  assert.match(symbolic.values.get('w').exact.text, /λ/)
  assert.equal(symbolic.values.get('w').exact.numeric, undefined)
  const numeric = evaluate([{ ...variable, cells: [['3']] }], [equation])
  assert.deepEqual(cells(numeric.values.get('w')), [['7']])
})

test('workspace equalities evaluate the difference with named inputs and radicals', () => {
  const objects = [2, 1, 1].map((value, index) => ({
    id: String(index),
    name: 'x_' + (index + 1),
    kind: 'scalar',
    cells: [[String(value)]],
  }))
  const equation = { name: 'w', op: 'expression', a: '2*x_1 - sqrt(3)*x_2 + 4*x_3 = 7', b: '' }
  const result = evaluate(objects, [equation])
  assert.equal(result.errors.size, 0)
  assert.ok(Math.abs(result.values.get('w').exact.numeric - (1 - Math.sqrt(3))) < 1e-9)
  assert.match(result.calculations.get('w').steps.at(-1).text, /is zero/)
  const invalid = evaluate(objects, [{ ...equation, a: 'x_1 = 2 = 3' }])
  assert.match(invalid.errors.get('w'), /one equals sign/)
})

test('worksheet notation handles multiplication by adjacency, transpose, trace, and absolute value', () => {
  const matrixValue = {
    id: 'A',
    name: 'A',
    kind: 'matrix',
    cells: [
      ['3', '1', '-2'],
      ['4', '5', '0'],
      ['2', '1', '-1'],
    ],
  }
  const equations = [
    { name: 'traceResult', op: 'expression', a: 'tr(Aᵀ − 2[1,0,0;0,1,0;0,0,1])' },
    { name: 'sineResult', op: 'expression', a: 'sin(0) + |-2|' },
    { name: 'planeResult', op: 'expression', a: '2(1,2,3) + (1,0,-3) = (3,4,3)' },
  ]
  const result = evaluate([matrixValue], equations)
  assert.equal(result.errors.size, 0)
  assert.deepEqual(cells(result.values.get('traceResult')), [['1']])
  assert.equal(result.values.get('sineResult').exact.numeric, 2)
  assert.deepEqual(cells(result.values.get('planeResult')), [['0'], ['0'], ['0']])
})

test('matrix operations enforce the 3 by 3 limit and keep triangular multiplicity', () => {
  assert.throws(() => calculate('rankNullity', matrix([1, 0, 0, 0])), /up to three/)
  const triangular = matrix([4, 1, 0], [0, 4, 0], [0, 0, 2])
  assert.deepEqual(cells(calculate('eigenvalues', triangular).value), [['4', '4', '2']])
  assert.ok(
    calculate('eigenvectors', triangular).steps.some(
      ({ substitution }) => substitution === 'λ = 4 · AM = 2 · GM = 1',
    ),
  )
})

test('all scalar, vector and matrix multiplication combinations use explicit operand rules', () => {
  const values = [scalar('-1/2'), vector(1, -2), matrix([1, 2], [0, -1])]
  assert.deepEqual(output('multiply', values[0], scalar('0.5')), [['-1/4']])
  for (const [value, expected] of [
    [values[1], [['-1/2'], ['1']]],
    [
      values[2],
      [
        ['-1/2', '-1'],
        ['0', '1/2'],
      ],
    ],
  ]) {
    assert.deepEqual(output('multiply', values[0], value), expected)
    assert.deepEqual(output('multiply', value, values[0]), expected)
  }
  assert.deepEqual(output('multiply', values[2], values[1]), [['-3'], ['2']])
  assert.deepEqual(output('multiply', values[2], values[2]), [
    ['1', '0'],
    ['0', '1'],
  ])
  assert.throws(
    () => calculate('multiply', values[1], values[1]),
    /Dot product.*Cross product.*Entrywise/,
  )
  assert.throws(() => calculate('multiply', values[1], values[2]), /row matrix/)
  assert.throws(() => calculate('divide', values[1], scalar(0)), /division by zero/i)
  assert.deepEqual(output('divide', values[2], scalar('-1/2')), [
    ['-2', '-4'],
    ['0', '2'],
  ])
  assert.deepEqual(output('hadamard', values[1], values[1]), [['1'], ['4']])
})

test('rational arithmetic parses groupings, unary priority, powers, roots and division', () => {
  for (const [input, expected] of [
    ['-2^2', '-4'],
    ['(-2)^2', '4'],
    ['2^3^2', '512'],
    ['(2/3)^-2', '9/4'],
    ['√(9/16)', '3/4'],
    ['sqrt(16) + 0.25', '17/4'],
    ['2³ ÷ 4', '2'],
    ['1−2.5', '-3/2'],
  ])
    assert.equal(String(parseCell(input)), expected, input)
  assert.throws(() => parseCell('0^-1'), /zero/i)
  assert.throws(() => parseCell('√(-1)'), /negative/)
  assert.throws(() => parseCell('1/(2−2)'), /division by zero/i)
  assert.deepEqual(output('power', matrix([1, 1], [0, 1]), scalar(3)), [
    ['1', '3'],
    ['0', '1'],
  ])
  assert.deepEqual(output('power', matrix([1, 1], [0, 1]), scalar(-2)), [
    ['1', '-2'],
    ['0', '1'],
  ])
  assert.deepEqual(output('power', matrix([0, 0], [0, 0]), scalar(0)), [
    ['1', '0'],
    ['0', '1'],
  ])
  assert.throws(() => calculate('power', matrix([0, 0], [0, 0]), scalar(-1)), /singular/)
})

test('equal and unequal vector dimensions and every rectangular product shape', () => {
  for (const rows of dimensions) {
    const ones = vector(...Array(rows).fill(1))
    const negative = vector(...Array(rows).fill(-1))
    assert.deepEqual(
      output('add', ones, negative),
      Array.from({ length: rows }, () => ['0']),
    )
    assert.deepEqual(output('dot', ones, negative), [[String(-rows)]])
    assert.deepEqual(
      output('project', ones, negative),
      Array.from({ length: rows }, () => ['1']),
    )
    for (const inner of dimensions) {
      const a = matrix(...Array.from({ length: rows }, () => Array(inner).fill(1)))
      assert.deepEqual(
        output('transpose', a),
        Array.from({ length: inner }, () => Array(rows).fill('1')),
      )
      assert.deepEqual(
        output('multiply', a, vector(...Array(inner).fill(-1))),
        Array.from({ length: rows }, () => [String(-inner)]),
      )
      assert.deepEqual(
        output('add', a, a),
        Array.from({ length: rows }, () => Array(inner).fill('2')),
      )
      assert.deepEqual(
        output('hadamard', a, a),
        Array.from({ length: rows }, () => Array(inner).fill('1')),
      )
      if (rows !== inner) {
        assert.throws(() => calculate('add', ones, vector(...Array(inner).fill(1))), /components/)
        assert.throws(() => calculate('multiply', a, ones), /one column/i)
        assert.throws(() => calculate('determinant', a), /square/i)
      }
      for (const cols of dimensions) {
        const b = matrix(...Array.from({ length: inner }, () => Array(cols).fill(-2)))
        assert.deepEqual(
          output('multiply', a, b),
          Array.from({ length: rows }, () => Array(cols).fill(String(-2 * inner))),
        )
      }
    }
  }
})

test('whole expressions and operand literals share dependency tracking and isolate invalid equations', () => {
  const run = (a) =>
    evaluate(
      [
        { id: 'a', name: 'a', kind: 'scalar', cells: [[a]] },
        { id: 'b', name: 'b', kind: 'scalar', cells: [['2']] },
      ],
      [
        { name: 'c', op: 'multiply', a: 'a', b: 'b' },
        { name: 'd', op: 'add', a: 'c', b: '3' },
        { name: 'w', op: 'expression', a: 'd × (2,4)', b: '' },
        { name: 'K', op: 'multiply', a: '[1,2;3,4]', b: '(3,1)' },
        { name: 'L', op: 'expression', a: '[[1,2],[3,4]] × (1,2)', b: '' },
        { name: 'root', op: 'expression', a: '√(2) × √(2)', b: '' },
        { name: 'bad', op: 'divide', a: 'w', b: '0' },
        { name: 'cycleA', op: 'expression', a: 'cycleB+1', b: '' },
        { name: 'cycleB', op: 'expression', a: 'cycleA+1', b: '' },
        { name: 'missing', op: 'expression', a: 'd + mystery', b: '' },
      ],
    )
  const first = run('5')
  assert.deepEqual(cells(first.values.get('w')), [['26'], ['52']])
  assert.deepEqual(cells(run('2').values.get('w')), [['14'], ['28']])
  assert.deepEqual(cells(first.values.get('K')), [['5'], ['13']])
  assert.deepEqual(cells(first.values.get('L')), [['5'], ['11']])
  assert.deepEqual(cells(first.values.get('root')), [['2']])
  assert.match(first.errors.get('bad'), /zero/i)
  assert.match(first.errors.get('cycleA'), /circle/)
  assert.match(first.errors.get('missing'), /mystery/)
  assert.equal(
    first.calculations.get('root').steps.filter((step) => step.stage === 'result').length,
    1,
  )
})

test('every toolbox operation and formula evaluates and produces a finite graph scene', () => {
  const a = matrix([2, 0], [0, 1]),
    b = matrix([1, 0], [0, 1]),
    u = vector(2, 3),
    v = vector(1, 0)
  const samples = {
    expression: [u],
    weightedDot: [u, v, a],
    add: [u, v],
    subtract: [u, v],
    scale: [scalar(2), u],
    multiply: [a, b],
    divide: [u, scalar(2)],
    power: [a, scalar(2)],
    squareRoot: [scalar(4)],
    hadamard: [u, v],
    dot: [u, v],
    project: [u, v],
    cross: [vector(1, 0, 0), vector(0, 1, 0)],
    magnitude: [u],
    normalize: [u],
    distance: [u, v],
    angle: [u, v],
    transpose: [a],
    determinant: [a],
    ref: [a],
    rref: [a],
    inverse: [a],
    rankNullity: [a],
    changeBasis: [a, u],
    gramSchmidt: [a],
    leastSquares: [a, u],
    characteristic: [a],
    eigenvalues: [a],
    eigenvectors: [a],
    diagonalize: [a],
  }
  for (const operation of operations) {
    assert.ok(samples[operation.id], operation.id)
    const calculation = calculate(operation.id, ...samples[operation.id])
    assert.equal(calculation.steps.at(-1).stage, 'result', operation.id)
    checkGraph(operation.id, samples[operation.id], calculation)
  }
  for (const formula of formulas) {
    const operands = formula.id === 'transform' ? [a, u] : samples[formula.op]
    const objects = operands.map((value, i) => ({
      id: String(i),
      name: 'v' + i,
      kind: value.kind,
      cells: cells(value),
    }))
    const result = evaluate(objects, [
      { name: 'result', op: formula.op, formulaId: formula.id, a: 'v0', b: 'v1', c: 'v2' },
    ])
    assert.equal(result.errors.size, 0, formula.id)
    assert.deepEqual(
      cells(result.values.get('result')),
      cells(calculate(formula.op, ...operands).value),
      formula.id,
    )
    checkGraph(formula.op, operands, result.calculations.get('result'), formula.id)
  }
})

function checkGraph(op, operands, calculation, label = op) {
  const objects = operands.map((value, i) => ({
    id: String(i),
    name: 'v' + i,
    kind: value.kind,
    cells: cells(value),
  }))
  const equation = { name: 'result', op, a: 'v0', b: 'v1', c: 'v2' }
  const values = new Map(objects.map(({ name }, i) => [name, operands[i]]))
  values.set('result', calculation.value)
  for (const step of equationSteps(equation, calculation, 'components')) {
    assert.ok(step.rule?.trim(), label)
    const scene = makeGraphScene(objects, values, equation, step, 'components', true)
    assert.ok(scene.motion.length > 0, label)
    assert.ok(
      scene.motion.every(({ coords, start }) =>
        [...coords, ...(start ?? [])].every(Number.isFinite),
      ),
      label,
    )
    if (step.stage === 'result')
      assert.ok(
        scene.motion.some(({ name }) => /^(result|\$angle-|rank$|λ|constant$)/.test(name)),
        label,
      )
  }
}

test('all toolbox and formula help examples have a symbolic walkthrough and exact output', () => {
  const ids = [...operations.map(({ id }) => 'operation:' + id), ...formulas.map(({ id }) => id)]
  for (const id of ids) {
    const { workspace } = formulaExample(id)
    const [equation] = workspace.equations
    const evaluation = evaluate(workspace.objects, workspace.equations)
    assert.equal(evaluation.errors.size, 0, id)
    const calculation = evaluation.calculations.get(equation.name)
    const steps = equationSteps(equation, calculation, 'components')
    assert.ok(
      steps.every(({ text, rule }) => text.trim() && rule?.trim()),
      id,
    )
    assert.ok(
      steps
        .slice(1, -1)
        .some(
          ({ formula, substitution, working, cells }) =>
            formula || substitution || working?.length || cells,
        ),
      id,
    )
    assert.deepEqual(steps.at(-1).cells, calculation.value.cells, id)
  }
})

test('magnitude keeps norm bars and connects the squared components to the square root', () => {
  const equation = { name: 'r', op: 'magnitude', a: 'v', b: '' }
  const steps = equationSteps(equation, calculate('magnitude', vector(3, 4)), 'components')
  assert.match(steps[0].rule, /r = ‖v‖/)
  assert.ok(steps.some(({ formula }) => formula === '(3)² + (4)² = 25'))
  assert.ok(steps.some(({ formula }) => formula === '√(25) = 5'))
})

test('matrix outlines connect the actual column sums in 2D and 3D', () => {
  const plane = matrixOutline(
    'A',
    [
      [2, 0, 1],
      [-1, 3, 0],
    ],
    'green',
  )
  assert.equal(plane.length, 4)
  assert.deepEqual(plane.at(-1).coords, [1, 3, 1])
  const box = matrixOutline(
    'B',
    [
      [2, 0, 1],
      [-1, 3, 0],
      [0, 1, -2],
    ],
    'green',
  )
  assert.equal(box.length, 12)
  assert.deepEqual(box.at(-1).coords, [1, 4, -1])
})
