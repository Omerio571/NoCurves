import { Fraction, one, rationalRoot, zero } from './arithmetic.ts'
import { determinant } from './matrixAlgorithms.ts'
import type { Step, Value } from './mathObjects.ts'

function eigen2(cells: Fraction[][]) {
  if (cells.length !== 2 || cells[0].length !== 2)
    throw Error('This spectral tool requires a 2 × 2 matrix.')
  const [[a, b], [c, d]] = cells
  const trace = a.add(d)
  const det = determinant(cells)
  const two = new Fraction(2n)
  const discriminant = trace.mul(trace).sub(new Fraction(4n).mul(det))
  if (discriminant.n < 0n)
    throw Error('This matrix has complex eigenvalues. This tool handles real rational eigenvalues.')
  const root = rationalRoot(discriminant)
  if (!root) {
    throw Error(
      'This matrix has irrational eigenvalues. This tool handles real rational eigenvalues.',
    )
  }
  const values = [trace.add(root).div(two), trace.sub(root).div(two)]
  const distinct = root.n ? values : [values[0]]
  const spaces = distinct.map((lambda) => {
    const rows = [
      [a.sub(lambda), b],
      [c, d.sub(lambda)],
    ]
    const row = rows.find((line) => line.some((value) => value.n !== 0n))
    return {
      lambda,
      rows,
      vectors: row
        ? [[row[1].neg(), row[0]]]
        : [
            [one, zero],
            [zero, one],
          ],
    }
  })
  return { trace, det, discriminant, root, values, spaces }
}

export function spectralOperation(
  op: 'eigenvalues' | 'eigenvectors' | 'diagonalize',
  x: Fraction[][],
  steps: Step[],
) {
  const start = (text: string) => steps.push({ text, stage: 'inputs' })
  const finish = (value: Value, explanation: string) => ({ value, explanation })
  const spectrum = eigen2(x)
  start('Look for directions that the matrix scales without turning.')
  steps.push({
    text: 'Set the characteristic polynomial equal to zero.',
    rule: 'det(λI − A) = λ² − tr(A)λ + det(A) = 0',
    formula: 'λ² − (' + spectrum.trace + ')λ + (' + spectrum.det + ') = 0',
  })
  steps.push({
    text: 'Solve the quadratic for λ.',
    rule: 'λ = (tr(A) ± √(tr(A)² − 4 det(A))) / 2',
    formula: spectrum.values.map((v) => v.toString()).join(', '),
    working: [
      {
        label: 'Find the discriminant',
        equation: `(${spectrum.trace})² − 4 × (${spectrum.det}) = ${spectrum.discriminant}`,
      },
      {
        label: 'Use the plus sign',
        equation: `λ₁ = (${spectrum.trace} + ${spectrum.root}) ÷ 2 = ${spectrum.values[0]}`,
      },
      {
        label: 'Use the minus sign',
        equation: `λ₂ = (${spectrum.trace} − ${spectrum.root}) ÷ 2 = ${spectrum.values[1]}`,
      },
    ],
  })
  if (op === 'eigenvalues')
    return finish(
      { kind: 'matrix', cells: [spectrum.values] },
      'Read the eigenvalues, including multiplicity.',
    )
  const vectors = spectrum.spaces.flatMap(({ vectors }) => vectors)
  for (const space of spectrum.spaces) {
    steps.push({
      text: 'Find the vectors sent to zero by this shifted matrix.',
      rule: '(A − λI)v = 0',
      formula: 'A − (' + space.lambda + ')I',
      cells: space.rows,
    })
    steps.push({
      text: 'Use an independent basis for this eigenspace.',
      rule: 'Av = λv',
      cells: space.vectors[0].map((_, i) => space.vectors.map((vector) => vector[i])),
      arrows: space.vectors.flatMap((vector, index) => [
        { label: 'Eigenvector ' + (index + 1), end: vector },
        {
          label: 'Mapped vector ' + (index + 1),
          end: vector.map((component) => component.mul(space.lambda)),
        },
      ]),
    })
  }
  const basis = vectors[0].map((_, i) => vectors.map((vector) => vector[i]))
  if (op === 'eigenvectors')
    return finish(
      { kind: 'matrix', cells: basis },
      'Each column is an eigenvector. Distinct eigenspaces appear in eigenvalue order.',
    )
  if (vectors.length < 2)
    throw Error(
      'This matrix cannot be diagonalized. Its eigenspace has only one independent eigenvector.',
    )
  steps.push({
    text: 'Put the independent eigenvectors in the columns of the change-of-basis matrix P.',
    rule: 'P = [v₁  v₂], so AP = PD',
    cells: basis,
  })
  return finish(
    {
      kind: 'matrix',
      cells: [
        [spectrum.values[0], zero],
        [zero, spectrum.values[1]],
      ],
    },
    'D = P⁻¹AP. Each diagonal entry scales its matching eigenvector.',
  )
}
