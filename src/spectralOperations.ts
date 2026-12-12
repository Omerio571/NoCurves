import { Fraction, one, rationalRoot, zero } from './arithmetic.ts'
import { determinant, reduceRows } from './matrixAlgorithms.ts'
import type { Step, Value } from './mathObjects.ts'

function triangularSpectrum(
  x: Fraction[][],
  op: 'eigenvalues' | 'eigenvectors' | 'diagonalize',
  steps: Step[],
) {
  if (x.length !== x[0].length) throw Error('Eigenvalues require a square matrix.')
  const upper = x.every((row, i) => row.every((entry, j) => i <= j || !entry.n))
  const lower = x.every((row, i) => row.every((entry, j) => i >= j || !entry.n))
  if (!upper && !lower) throw Error('For matrices larger than 2 × 2, use a triangular matrix.')
  const eigenvalues = x.map((row, i) => row[i])
  steps.push({
    text: 'A triangular matrix has its eigenvalues on the diagonal. Repeated entries count toward algebraic multiplicity.',
    rule: 'λᵢ = Aᵢᵢ',
    cells: [eigenvalues],
  })
  if (op === 'eigenvalues')
    return {
      value: { kind: 'matrix', cells: [eigenvalues] } as Value,
      explanation: 'Read the diagonal eigenvalues with multiplicity.',
    }
  const basis = [
    ...new Map(eigenvalues.map((lambda) => [String(lambda), lambda])).values(),
  ].flatMap((lambda) => {
    const shifted = x.map((row, i) => row.map((entry, j) => (i === j ? entry.sub(lambda) : entry)))
    const { cells, rank } = reduceRows(shifted, x.length)
    const pivots = cells.slice(0, rank).map((row) => row.findIndex((entry) => entry.n))
    const free = eigenvalues.map((_, i) => i).filter((i) => !pivots.includes(i))
    steps.push({
      text: 'Count occurrences on the diagonal for algebraic multiplicity and free variables for geometric multiplicity.',
      rule: 'GM = dim ker(A − λI)',
      substitution: `λ = ${lambda} · AM = ${eigenvalues.filter((value) => !value.sub(lambda).n).length} · GM = ${free.length}`,
      cells,
    })
    return free.map((column) => ({
      lambda,
      vector: eigenvalues.map((_, i) =>
        i === column ? one : pivots.includes(i) ? cells[pivots.indexOf(i)][column].neg() : zero,
      ),
    }))
  })
  if (op === 'diagonalize' && basis.length !== x.length)
    throw Error('This matrix does not have enough independent eigenvectors to diagonalize.')
  const cells =
    op === 'diagonalize'
      ? x.map((row, i) => row.map((_, j) => (i === j ? basis[i].lambda : zero)))
      : x.map((_, i) => basis.map(({ vector }) => vector[i]))
  return {
    value: { kind: 'matrix', cells } as Value,
    explanation:
      op === 'diagonalize' ? 'Read the diagonal form.' : 'Each column is an eigenvector.',
  }
}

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
  if (x.length > 2 || x[0].length > 2) return triangularSpectrum(x, op, steps)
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
