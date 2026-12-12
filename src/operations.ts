import { one, rationalPower, rationalRoot, zero } from './arithmetic.ts'
import type { Fraction } from './arithmetic.ts'
import { mathDisplay } from './config/math.ts'
import { determinant, reduceRows } from './matrixAlgorithms.ts'
import { matrixApplication } from './matrixApplications.ts'
import { spectralOperation } from './spectralOperations.ts'
import type { Operation, Step, Value } from './mathObjects.ts'
import { operations } from './operationDefinitions.ts'
import { dotProduct, scalarValue, vectorMeasurement } from './vectorOperations.ts'
import { applyRadicalFactor, radicalFactor, symbolicScalar } from './scalarExpressions.ts'

const scalar = scalarValue
function assertShape(value: Value) {
  const rows = value.cells.length,
    columns = value.cells[0]?.length ?? 0
  if (
    rows < 1 ||
    rows > mathDisplay.maxDimension ||
    columns < 1 ||
    columns > mathDisplay.maxDimension ||
    value.cells.some((row) => row.length !== columns)
  ) {
    throw Error(
      'Use up to three rows and three columns, with the same number of entries in each row.',
    )
  }
  if (value.kind === 'scalar' && (rows !== 1 || columns !== 1))
    throw Error('A scalar has exactly one value.')
  if (value.kind === 'vector' && columns !== 1)
    throw Error('Enter a vector as one column of components.')
}
export function calculate(
  op: Operation,
  a: Value,
  b?: Value,
  c?: Value,
): { value: Value; steps: Step[] } {
  assertShape(a)
  if (b) assertShape(b)
  if (c) assertShape(c)
  const definition = operations.find((item) => item.id === op)!
  if (
    !definition.inputs[0].includes(a.kind) ||
    (definition.inputs[1] && (!b || !definition.inputs[1].includes(b.kind)))
  ) {
    const index = definition.inputs[0].includes(a.kind) ? 1 : 0
    throw Error(
      definition.label +
        ' requires ' +
        definition.inputs[index].join(' or ') +
        ' input in the ' +
        (index === 0 ? 'first' : 'second') +
        ' position.',
    )
  }
  if (op === 'expression')
    return {
      value: a,
      steps: [
        {
          text: 'Read the value of the expression.',
          cells: a.cells,
          exact: a.exact,
          stage: 'result',
        },
      ],
    }
  const x = a.cells
  const y = b?.cells ?? []
  const steps: Step[] = []
  const start = (text: string) => steps.push({ text, stage: 'inputs' })
  const finish = (value: Value, text: string, arrows?: Step['arrows']) => ({
    value,
    steps: [
      ...steps,
      { text, cells: value.cells, exact: value.exact, stage: 'result' as const, arrows },
    ],
  })
  const dot = dotProduct
  if (op === 'weightedDot') {
    if (!c || c.kind !== 'matrix' || !b)
      throw Error('Choose a symmetric positive-definite weight matrix as the third operand.')
    if (a.exact || b.exact || c.exact)
      throw Error('The weighted inner product currently requires rational entries.')
    const n = x.length,
      weights = c.cells
    if (y.length !== n || weights.length !== n || weights[0].length !== n)
      throw Error('Both vectors and the square weight matrix must agree in dimension.')
    if (weights.some((row, i) => row.some((entry, j) => entry.sub(weights[j][i]).n !== 0n)))
      throw Error(
        'An inner product needs symmetric weights. Match the entries across the main diagonal.',
      )
    for (let count = 1; count <= n; count++) {
      if (determinant(weights.slice(0, count).map((row) => row.slice(0, count))).n <= 0n)
        throw Error(
          'An inner product needs positive-definite weights so every nonzero vector has strictly positive squared length.',
        )
    }
    steps.push({
      text: 'Multiply the second vector by the weight matrix. Each column of W is scaled by the corresponding coordinate of v.',
      rule: 't = Wv, then ⟨u, v⟩₍W₎ = u · t',
      stage: 'inputs',
      arrows: [
        { label: 'Input v', end: y.map(([entry]) => entry) },
        ...y.map((_, i) => ({ label: 'W column ' + (i + 1), end: weights.map((row) => row[i]) })),
      ],
    })
    const mapped = calculate('multiply', c, b)
    steps.push(
      ...mapped.steps
        .filter((step) => step.stage !== 'result')
        .map((step) => ({
          ...step,
          phase: 'Apply the weight matrix',
          rule: '(Wv)ᵢ = row i of W · v',
          operandFocus: step.operandFocus?.map((focus) => ({
            ...focus,
            operand: focus.operand === 0 ? 2 : 1,
          })),
        })),
    )
    const mappedVector = mapped.value.cells.map((row) => row[0])
    const weightedArrow = { label: 'Wv', end: mappedVector }
    steps.push({
      phase: 'Apply the weight matrix',
      rule: 't = Wv',
      formula: 'Wv = (' + mappedVector.join(', ') + ')',
      text: 'The new vector Wv incorporates the weights. Take its dot product with the first vector.',
      arrows: [weightedArrow],
      cells: mapped.value.cells,
    })
    const product = calculate('dot', a, mapped.value)
    steps.push(
      ...product.steps
        .filter((step) => step.stage !== 'result')
        .map((step) => ({
          ...step,
          phase: 'Take the dot product',
          rule: 'u · t = Σ uᵢtᵢ, where t = Wv',
          arrows: [
            weightedArrow,
            ...(
              step.arrows ?? [{ label: 'First vector u', end: x.map(([entry]) => entry) }]
            ).filter((arrow) => !(step.stage === 'inputs' && arrow.label === 'Second vector')),
          ],
          operandFocus: step.active?.map((row) => ({ operand: 0, row })),
        })),
    )
    return finish(product.value, 'Read the weighted inner product.', [weightedArrow])
  }
  if (a.exact || b?.exact) {
    const left = radicalFactor(a)
    const right = b && radicalFactor(b)
    if (left && right && ['multiply', 'scale', 'dot', 'cross', 'hadamard', 'divide'].includes(op)) {
      const raw = calculate(op, left.value, right.value)
      const radicand =
        op === 'divide' ? left.radicand.div(right.radicand) : left.radicand.mul(right.radicand)
      start('Combine the rational entries and keep the common square-root factor exact.')
      return finish(
        applyRadicalFactor(raw.value, radicand),
        'Apply the square-root factor to the result.',
      )
    }
    if (left && right && ['add', 'subtract'].includes(op) && !left.radicand.sub(right.radicand).n) {
      const raw = calculate(op, left.value, right.value)
      start('Combine the matching rational entries over their common square-root denominator.')
      return finish(applyRadicalFactor(raw.value, left.radicand), 'Keep the shared denominator.')
    }
    if (left && op === 'normalize') return calculate(op, left.value)
    const value = symbolicScalar(op, a, b)
    if (value) {
      start('Substitute the exact inputs into the expression.')
      return finish(value, 'Read the exact expression and its approximation when available.')
    }
    throw Error('This operation needs rational inputs or a supported common square-root factor.')
  }
  if (
    op === 'cross' ||
    op === 'magnitude' ||
    op === 'normalize' ||
    op === 'distance' ||
    op === 'angle'
  ) {
    start('Start with the original vector components.')
    const value = vectorMeasurement(op, a, b, steps)
    return finish(
      value,
      op === 'cross' ? 'The result is perpendicular to both inputs.' : 'Read the exact result.',
    )
  }
  if (op === 'add' || op === 'subtract' || op === 'hadamard') {
    if (a.kind !== b?.kind)
      throw Error(
        'Both objects must have the same shape and type. Choose two scalars, two vectors, or two matrices as appropriate.',
      )
    if (x.length !== y.length || x[0].length !== y[0].length)
      throw Error(
        'Both objects must have the same shape. Choose ' +
          (a.kind === 'vector'
            ? 'vectors with the same number of components.'
            : 'matrices with the same row and column counts.'),
      )
    const add = op === 'add'
    const entrywise = op === 'hadamard'
    start('Line up entries in the same positions.')
    if (a.kind === 'vector' && !entrywise)
      steps.push({
        text: add
          ? 'Move the second arrow to the tip of the first. Its direction and length stay the same.'
          : 'Reverse the second arrow and move it to the tip of the first.',
        stage: 'translate',
      })
    const cells = x.map((row, i) =>
      row.map((v, j) => {
        const right = y[i][j]
        const result = entrywise ? v.mul(right) : add ? v.add(right) : v.sub(right)
        steps.push({
          text:
            a.kind === 'matrix'
              ? `Combine the entries in row ${i + 1}, column ${j + 1}.`
              : a.kind === 'vector'
                ? `Combine component ${i + 1} from each vector.`
                : 'Combine the two numbers.',
          formula: v + (entrywise ? ' × ' : add ? ' + ' : ' − ') + '(' + right + ') = ' + result,
          active: [i],
          operandFocus: [
            { operand: 0, row: i, column: j },
            { operand: 1, row: i, column: j },
          ],
        })
        return result
      }),
    )
    return finish({ kind: a.kind, cells }, 'Read the result in the original coordinate order.')
  }
  if (
    op === 'scale' ||
    op === 'divide' ||
    (op === 'multiply' && (a.kind === 'scalar' || b?.kind === 'scalar'))
  ) {
    const divide = op === 'divide'
    const leftScalar = a.kind === 'scalar' && !divide
    const target = leftScalar ? b! : a
    const factor = (leftScalar ? a : b!).cells[0][0]
    if (divide && !factor.n) throw Error('Division by zero is undefined. Choose a nonzero scalar.')
    start(
      divide
        ? 'Divide every entry by the same scalar.'
        : 'Multiply every entry by the same scalar.',
    )
    const cells = target.cells.map((row, i) =>
      row.map((v, j) => {
        const result = divide ? v.div(factor) : v.mul(factor)
        const formula = divide
          ? v + ' ÷ (' + factor + ')'
          : leftScalar
            ? factor + ' × (' + v + ')'
            : v + ' × (' + factor + ')'
        steps.push({
          text:
            target.kind === 'matrix'
              ? `Scale the entry in row ${i + 1}, column ${j + 1}.`
              : target.kind === 'vector'
                ? `Scale component ${i + 1}.`
                : 'Apply the scalar to the input number.',
          formula: formula + ' = ' + result,
          active: [i],
          arrows:
            target.kind === 'vector'
              ? [
                  {
                    label: 'Original component',
                    end: target.cells.map((_, j) => (i === j ? v : zero)),
                  },
                  {
                    label: 'Scaled component',
                    end: target.cells.map((_, j) => (i === j ? result : zero)),
                  },
                ]
              : undefined,
        })
        return result
      }),
    )
    return finish(
      { kind: target.kind, cells },
      'The scalar changes every component by the same factor.',
    )
  }
  if (op === 'squareRoot') {
    const value = x[0][0]
    if (value.n < 0n) throw Error('A negative number has no real square root.')
    const root = rationalRoot(value)
    steps.push({
      text: 'Find the nonnegative number whose square equals the input.',
      formula: '√(' + value + ')',
    })
    return finish(
      root ? scalar(root) : scalar(value, { type: 'root', radicand: value }),
      'The square root is exact.',
    )
  }
  if (op === 'power') {
    const exponent = y[0][0]
    if (a.kind === 'scalar') {
      const result = rationalPower(x[0][0], exponent)
      steps.push({
        text: 'Apply the whole-number exponent. A negative exponent uses a reciprocal.',
        formula: '(' + x[0][0] + ')^(' + exponent + ') = ' + result,
      })
      return finish(scalar(result), 'Read the exact power.')
    }
    if (x.length !== x[0].length)
      throw Error(
        'Matrix powers require a square matrix so the repeated products have matching dimensions.',
      )
    if (exponent.d !== 1n || exponent.n < -100n || exponent.n > 100n)
      throw Error('Use a whole-number matrix exponent from −100 to 100.')
    let result: Value = {
      kind: 'matrix',
      cells: x.map((row, i) => row.map((_, j) => (i === j ? one : zero))),
    }
    const base = exponent.n < 0n ? calculate('inverse', a).value : a
    start(
      exponent.n < 0n
        ? 'Use the inverse as the base for this negative power.'
        : 'Start with the identity matrix.',
    )
    for (let i = 0; i < Math.abs(Number(exponent.n)); i++) {
      result = calculate('multiply', result, base).value
      steps.push({
        text: 'Multiply by one more copy of the base.',
        rule: 'Pₖ = Pₖ₋₁ B, where B is the base',
        formula: 'P' + (i + 1) + ' = P' + i + ' × B',
        cells: result.cells,
      })
    }
    return finish(result, 'Read the resulting matrix power.')
  }
  if (op === 'dot' || op === 'project') {
    if (x.length !== y.length) throw Error('Both vectors must have the same number of components.')
    const left = x.map((row) => row[0])
    const right = y.map((row) => row[0])
    const product = dot(left, right)
    steps.push({
      text: 'Multiply matching components and add those products.',
      stage: 'inputs',
      arrows: [
        { label: 'First vector', end: left },
        { label: 'Second vector', end: right },
      ],
    })
    left.forEach((value, i) =>
      steps.push({
        text: 'Multiply component ' + (i + 1) + ' from each vector.',
        rule: 'pᵢ = uᵢ × vᵢ',
        formula: value + ' × (' + right[i] + ') = ' + value.mul(right[i]),
        active: [i],
        arrows: [
          { label: 'First component', end: left.map((_, j) => (i === j ? value : zero)) },
          { label: 'Second component', end: right.map((_, j) => (i === j ? right[i] : zero)) },
          { label: 'Component product', end: [value.mul(right[i])], scalar: true },
        ],
      }),
    )
    steps.push({
      text: 'Sum the component products to find the dot product.',
      rule: 'u · v = Σ uᵢvᵢ',
      working: [
        ...left.map((value, i) => ({
          label: 'Component ' + (i + 1),
          equation: `(${value}) × (${right[i]}) = ${value.mul(right[i])}`,
        })),
        {
          label: 'Add the products',
          equation:
            left.map((value, i) => '(' + value.mul(right[i]) + ')').join(' + ') + ' = ' + product,
        },
      ],
      arrows: [{ label: 'Sum of products', end: [product], scalar: true }],
      formula:
        left.map((v, i) => '(' + v + ' × ' + right[i] + ')').join(' + ') +
        ' = ' +
        left.map((v, i) => v.mul(right[i])).join(' + ') +
        ' = ' +
        product,
    })
    if (op === 'dot') return finish(scalar(product), 'The dot product is a scalar.')
    const lengthSquared = dot(right, right)
    if (!lengthSquared.n) throw Error('The zero vector does not define a projection direction.')
    const factor = product.div(lengthSquared)
    steps.push({
      text: 'Divide by the squared length of the target vector.',
      rule: 'c = (u · v) / ‖v‖²',
      formula: product + ' ÷ ' + lengthSquared + ' = ' + factor,
      working: [
        {
          label: 'Square and add the target components',
          equation: right.map((entry) => '(' + entry + ')²').join(' + ') + ' = ' + lengthSquared,
        },
        {
          label: 'Find the projection multiplier',
          equation: product + ' ÷ ' + lengthSquared + ' = ' + factor,
        },
        {
          label: 'Scale the target vector',
          equation: 'projᵥ(u) = (' + factor + ') × (' + right.join(', ') + ')',
        },
      ],
      arrows: [
        { label: 'Projection', end: right.map((v) => v.mul(factor)) },
        { label: 'Perpendicular residual', start: right.map((v) => v.mul(factor)), end: left },
      ],
    })
    return finish(
      { kind: 'vector', cells: right.map((v) => [v.mul(factor)]) },
      'Scale the target vector by this factor to get the projection.',
    )
  }
  if (op === 'multiply') {
    if (a.kind === 'vector' && b?.kind === 'vector')
      throw Error(
        'Choose Dot product, Cross product, or Entrywise product to specify how to multiply two vectors.',
      )
    if (a.kind === 'vector')
      throw Error(
        'Vectors are columns. To multiply on the left, enter a row matrix with one entry for each row of the right-hand matrix.',
      )
    if (x[0].length !== y.length)
      throw Error(
        'The first matrix needs one column for each row of the second object. Choose matching inner dimensions.',
      )
    const pair = (i: number, j: number) => ({
      operandFocus: [
        { operand: 0, row: i },
        { operand: 1, column: j },
      ],
      arrows: [
        { label: 'Left row ' + (i + 1), end: x[i] },
        { label: 'Right column ' + (j + 1), end: y.map((row) => row[j]) },
      ],
    })
    steps.push({
      stage: 'inputs',
      text: 'Pair each row of the first matrix with a column of the second object. Start with the first pair.',
      ...pair(0, 0),
    })
    if (b?.kind === 'vector') {
      steps.push({
        phase: 'Apply the matrix',
        text: 'Scale each matrix column by the matching coordinate of the input vector.',
        staggerArrows: true,
        rule: 'Av = v₁a₁ + v₂a₂ + ⋯, where aᵢ is column i of A',
        working: y.map(([factor], column) => ({
          label: 'Scale column ' + (column + 1),
          equation: '(' + factor + ') × (' + x.map((row) => row[column]).join(', ') + ')',
        })),
        arrows: y.map(([factor], column) => ({
          label: 'Scaled column ' + (column + 1),
          end: x.map((row) => row[column].mul(factor)),
        })),
      })
    }
    const cells = x.map((row, i) =>
      y[0].map((_, j) => {
        const column = y.map((line) => line[j])
        const result = dot(row, column)
        const focus = pair(i, j)
        steps.push({
          text: 'Combine row ' + (i + 1) + ' with column ' + (j + 1) + '.',
          rule:
            b?.kind === 'vector' ? '(Av)ᵢ = row i of A · v' : '(AB)ᵢⱼ = row i of A · column j of B',
          formula:
            row.map((v, k) => '(' + v + ' × ' + column[k] + ')').join(' + ') + ' = ' + result,
          working: [
            ...row.map((entry, k) => ({
              label: 'Pair ' + (k + 1),
              equation: `(${entry}) × (${column[k]}) = ${entry.mul(column[k])}`,
            })),
            {
              label: 'Add the products',
              equation:
                row.map((entry, k) => '(' + entry.mul(column[k]) + ')').join(' + ') +
                ' = ' +
                result,
            },
          ],
          cells: [row, column],
          workingResultLabel: 'Row and column used',
          active: [0, 1],
          operandFocus: focus.operandFocus,
          arrows: [
            ...focus.arrows,
            b!.kind === 'vector'
              ? {
                  label: 'Output component ' + (i + 1),
                  end: x.map((_, k) => (i === k ? result : zero)),
                }
              : { label: 'Entry (' + (i + 1) + ', ' + (j + 1) + ')', end: [result], scalar: true },
          ],
        })
        return result
      }),
    )
    return finish({ kind: b!.kind, cells }, 'Place each result where its row and column meet.')
  }
  if (op === 'transpose') {
    start('Read each original row in order.')
    x.forEach((row, i) =>
      steps.push({
        text: 'Move row ' + (i + 1) + ' into column ' + (i + 1) + ' of the transpose.',
        rule: '(Aᵀ)ⱼᵢ = Aᵢⱼ',
        cells: row.map((entry) => [entry]),
        operandFocus: [{ operand: 0, row: i }],
        arrows: [{ label: 'New column ' + (i + 1), end: row }],
      }),
    )
    return finish(
      { kind: 'matrix', cells: x[0].map((_, j) => x.map((row) => row[j])) },
      'Each original row becomes a column.',
    )
  }
  if (
    op === 'characteristic' ||
    op === 'rankNullity' ||
    op === 'changeBasis' ||
    op === 'leastSquares' ||
    op === 'gramSchmidt'
  ) {
    const { value, explanation } = matrixApplication(op, x, y, steps)
    return finish(value, explanation)
  }
  if (op === 'determinant') {
    const result = determinant(x)
    start('Expand along the first row with alternating signs.')
    const contributions: Fraction[] = []
    if (x.length > 1) {
      x[0].forEach((v, j) => {
        const minorCells = x.slice(1).map((row) => row.filter((_, k) => k !== j))
        const minor = determinant(minorCells)
        const sign = j % 2 ? '−' : '+'
        const term = j % 2 ? v.mul(minor).neg() : v.mul(minor)
        contributions.push(term)
        steps.push({
          text: 'Omit row 1 and column ' + (j + 1) + ' to find the minor.',
          rule: 'Signed term = (−1)¹⁺ʲ × A₁ⱼ × det(M₁ⱼ)',
          formula: sign + ' (' + v + ') × (' + minor + ') = ' + term,
          cells: minorCells,
          active: [0],
          operandFocus: [{ operand: 0, row: 0, column: j }],
        })
      })
      steps.push({
        text: 'Add the signed terms from the first row.',
        rule: 'det(A) = sum of the signed terms',
        formula: contributions.map((term) => '(' + term + ')').join(' + ') + ' = ' + result,
      })
    } else {
      steps.push({
        text: 'A one-entry matrix has that entry as its determinant.',
        rule: 'det([a]) = a',
        formula: 'det([' + x[0][0] + ']) = ' + result,
      })
    }
    const measure = x.length === 2 ? 'area' : 'volume'
    const meaning =
      x.length < 2
        ? 'The determinant is the sole entry.'
        : !result.n
          ? 'The image collapses, so its ' + measure + ' is zero.'
          : 'The absolute value is the ' +
            measure +
            ' scale. The sign ' +
            (result.n < 0n
              ? 'indicates a reversal of orientation.'
              : 'indicates preserved orientation.')
    return finish(scalar(result), meaning)
  }
  if (op === 'eigenvalues' || op === 'eigenvectors' || op === 'diagonalize') {
    const { value, explanation } = spectralOperation(op, x, steps)
    return finish(value, explanation)
  }
  if (op === 'inverse' && x.length !== x[0].length)
    throw Error('An inverse requires a square matrix.')
  const invert = op === 'inverse'
  const initial = invert
    ? x.map((row, i) => [...row, ...row.map((_, j) => (i === j ? one : zero))])
    : x
  steps.push({
    text: invert
      ? 'Place the identity matrix to the right of the original.'
      : 'Start with the original matrix.',
    cells: initial,
    stage: 'inputs',
  })
  const reduction = reduceRows(initial, x[0].length, op !== 'ref')
  if (invert && reduction.rank < x.length)
    throw Error('This matrix is singular. Its determinant is zero, so it has no inverse.')
  steps.push(...reduction.steps)
  const cells = invert ? reduction.cells.map((row) => row.slice(x.length)) : reduction.cells
  return finish(
    { kind: 'matrix', cells },
    invert
      ? 'The right half is the inverse.'
      : op === 'ref'
        ? 'The matrix is in row echelon form.'
        : 'The matrix is in reduced row echelon form.',
  )
}
