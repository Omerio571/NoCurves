import { Fraction, one } from './arithmetic.ts'
import { determinant, reduceRows } from './matrixAlgorithms.ts'
import type { Step, Value } from './mathObjects.ts'
import { dotProduct as dot } from './vectorOperations.ts'

export function matrixApplication(
  op: 'characteristic' | 'rankNullity' | 'changeBasis' | 'leastSquares' | 'gramSchmidt',
  x: Fraction[][],
  y: Fraction[][],
  steps: Step[],
) {
  const start = (text: string) => steps.push({ text, stage: 'inputs' })
  const finish = (value: Value, explanation: string) => ({ value, explanation })
  if (op === 'characteristic') {
    if (x.length !== 2 || x[0].length !== 2)
      throw Error('This characteristic equation template requires a 2 × 2 matrix.')
    const trace = x[0][0].add(x[1][1])
    const det = determinant(x)
    start('Compute the trace and determinant.')
    steps.push({
      text: 'Use the characteristic polynomial det(λI − A).',
      rule: 'p(λ) = λ² − tr(A)λ + det(A)',
      formula: 'λ² − (' + trace + ')λ + (' + det + ') = 0',
      working: [
        {
          label: 'Add the diagonal entries',
          equation: `tr(A) = ${x[0][0]} + (${x[1][1]}) = ${trace}`,
        },
        {
          label: 'Find the determinant',
          equation: `det(A) = (${x[0][0]} × ${x[1][1]}) − (${x[0][1]} × ${x[1][0]}) = ${det}`,
        },
        { label: 'Build the polynomial', equation: `p(λ) = λ² − (${trace})λ + (${det})` },
      ],
    })
    return finish(
      { kind: 'matrix', cells: [[one, trace.neg(), det]] },
      'These are the coefficients in descending powers of λ.',
    )
  }
  if (op === 'rankNullity') {
    const { rank, steps: reduction } = reduceRows(x, x[0].length, false)
    start('Find a pivot in each independent row.')
    steps.push(...reduction)
    const nullity = x[0].length - rank
    steps.push({
      text: 'Subtract the number of pivots from the number of columns.',
      rule: 'nullity(A) = columns(A) − rank(A)',
      formula: x[0].length + ' − ' + rank + ' = ' + nullity,
    })
    return finish(
      { kind: 'matrix', cells: [[new Fraction(BigInt(rank)), new Fraction(BigInt(nullity))]] },
      'Read rank first and nullity second.',
    )
  }
  if (op === 'changeBasis' || op === 'leastSquares') {
    if (x.length !== y.length)
      throw Error('The vector needs one component for each row of the matrix.')
    const leastSquares = op === 'leastSquares'
    if (!leastSquares && x.length !== x[0].length)
      throw Error('A change-of-basis matrix must be square.')
    const columns = x[0].map((_, j) => x.map((row) => row[j]))
    const augmented = leastSquares
      ? columns.map((column) => [
          ...columns.map((other) => dot(column, other)),
          dot(
            column,
            y.map((row) => row[0]),
          ),
        ])
      : x.map((row, i) => [...row, y[i][0]])
    const size = x[0].length
    steps.push({
      text: leastSquares
        ? 'Form the normal equations AᵀA x̂ = Aᵀb.'
        : 'Write P c = v as an augmented system.',
      rule: leastSquares ? '(AᵀA)x̂ = Aᵀb' : '[P | v] → [I | c]',
      cells: augmented,
      stage: 'inputs',
    })
    const reduction = reduceRows(augmented, size)
    if (reduction.rank < size)
      throw Error(
        leastSquares
          ? 'The columns are dependent. This system has no unique least-squares solution.'
          : 'The columns are dependent and do not form a basis.',
      )
    steps.push(...reduction.steps)
    return finish(
      { kind: 'vector', cells: reduction.cells.map((row) => [row[size]]) },
      leastSquares
        ? 'Read the least-squares solution from the last column.'
        : 'Read the coordinates in the new basis.',
    )
  }
  {
    const basis: { direction: Fraction[]; label: string }[] = []
    const columns = x[0].map((_, j) => x.map((row) => row[j]))
    const tuple = (vector: Fraction[]) => '(' + vector.join(', ') + ')'
    steps.push({
      text: 'Read the input matrix as column vectors. Each arrow represents one column.',
      cells: x,
      stage: 'inputs',
    })
    columns.forEach((column, index) => {
      const columnLabel = 'v' + (index + 1)
      const label = 'q' + (index + 1)
      const operandFocus = [{ operand: 0, column: index }]
      let remaining = column
      for (const { direction, label: basisLabel } of basis) {
        const numerator = dot(remaining, direction)
        const denominator = dot(direction, direction)
        const factor = numerator.div(denominator)
        const projection = direction.map((entry) => entry.mul(factor))
        const residual = remaining.map((entry, i) => entry.sub(projection[i]))
        const arrows = [
          { label: columnLabel + ' remainder', end: remaining },
          { label: basisLabel, end: direction },
          { label: 'Projection onto ' + basisLabel, end: projection },
        ]
        steps.push({
          text: 'Find how much of the current remainder r points along ' + basisLabel + '.',
          rule:
            'p = (r · ' +
            basisLabel +
            ') / (' +
            basisLabel +
            ' · ' +
            basisLabel +
            ') × ' +
            basisLabel,
          working: [
            {
              label: 'Dot the remainder with the direction',
              equation: `r · ${basisLabel} = ${tuple(remaining)} · ${tuple(direction)} = ${numerator}`,
            },
            {
              label: 'Dot the direction with itself',
              equation: `${basisLabel} · ${basisLabel} = ${tuple(direction)} · ${tuple(direction)} = ${denominator}`,
            },
            { label: 'Find the multiplier', equation: `${numerator} ÷ ${denominator} = ${factor}` },
            {
              label: 'Scale the direction by that multiplier',
              equation: `p = (${factor}) × ${tuple(direction)}`,
            },
          ],
          formula:
            'Projection = (' +
            tuple(remaining) +
            ' · ' +
            tuple(direction) +
            ') / (' +
            tuple(direction) +
            ' · ' +
            tuple(direction) +
            ') × ' +
            tuple(direction) +
            '\n= (' +
            numerator +
            ' / ' +
            denominator +
            ') · ' +
            tuple(direction) +
            ' = ' +
            tuple(projection),
          cells: projection.map((entry) => [entry]),
          arrows,
          operandFocus,
        })
        steps.push({
          text:
            'Subtract the projection. The arrow from the projection tip to the current tip is perpendicular to ' +
            basisLabel +
            '.',
          rule: 'r′ = r − p',
          working: remaining.map((entry, component) => ({
            label: 'Component ' + (component + 1),
            equation: `${entry} − (${projection[component]}) = ${residual[component]}`,
          })),
          formula: tuple(remaining) + ' − ' + tuple(projection) + ' = ' + tuple(residual),
          cells: residual.map((entry) => [entry]),
          arrows: [
            ...arrows,
            { label: 'Perpendicular remainder', start: projection, end: remaining },
          ],
          operandFocus,
        })
        remaining = residual
      }
      const independent = remaining.some((entry) => entry.n)
      steps.push({
        text: independent
          ? basis.length
            ? 'Move the remainder to the origin. It is perpendicular to every direction kept so far.'
            : 'Keep the first nonzero column as the starting direction.'
          : 'The remainder is zero. This column contributes no new direction.',
        rule: independent ? label + ' = ' + (basis.length ? 'r' : columnLabel) : undefined,
        formula: (independent ? label : columnLabel + ' remainder') + ' = ' + tuple(remaining),
        cells: remaining.map((entry) => [entry]),
        arrows: [
          ...basis.map(({ direction, label }) => ({ label, end: direction })),
          { label, end: remaining },
        ],
        operandFocus,
      })
      if (independent) basis.push({ direction: remaining, label })
    })
    if (basis.length === 0)
      throw Error('Only the zero vector is spanned. The orthogonal basis is empty.')
    return finish(
      { kind: 'matrix', cells: x.map((_, i) => basis.map(({ direction }) => direction[i])) },
      'The remaining columns form an orthogonal basis.',
    )
  }
}
