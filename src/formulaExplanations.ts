import { formulas } from './formulas.ts'
import type { ObjectEntry, Operation } from './mathObjects.ts'
import { operations } from './operationDefinitions.ts'
import type { Workspace } from './storage.ts'

const vector = (name: string, ...cells: string[]): ObjectEntry => ({
  id: name,
  name,
  kind: 'vector',
  cells: cells.map((cell) => [cell]),
})
const matrix = (name: string, ...rows: string[][]): ObjectEntry => ({
  id: name,
  name,
  kind: 'matrix',
  cells: rows,
})
const u = vector('u', '3', '4'),
  v = vector('v', '1', '2'),
  e = vector('e', '1', '0')
const A = matrix('A', ['2', '1'], ['0', '1'])
const B = matrix('B', ['0', '1'], ['1', '0'])
const R = matrix('R', ['1', '2'], ['2', '4'])
const P = matrix('P', ['1', '1'], ['0', '1'])
const C = matrix('C', ['1', '0'], ['1', '1'], ['1', '2'])
const b = vector('b', '1', '2', '2')
const scalar = (name: string, cell: string): ObjectEntry => ({
  id: name,
  name,
  kind: 'scalar',
  cells: [[cell]],
})

type Note = { symbols: string; reason: string; givens: ObjectEntry[] }
const notes: Record<string, Note> = {
  weighted: {
    symbols: 'u and v are vectors. W is a symmetric positive-definite weight matrix.',
    reason:
      'W modifies the contribution of each coordinate and preserves strictly positive squared lengths.',
    givens: [u, v, matrix('W', ['2', '0'], ['0', '1'])],
  },
  addition: {
    symbols: 'u and v are vectors in the same coordinate system.',
    reason: 'Displacements along each individual axis add independently.',
    givens: [u, v],
  },
  subtraction: {
    symbols: 'u and v are vectors in the same coordinate system.',
    reason: 'Reversing v gives the displacement that cancels it, leaving the difference.',
    givens: [u, v],
  },
  norm: {
    symbols: 'u is the example vector. ‖u‖ is its length.',
    reason: 'The squared perpendicular components add by the Pythagorean theorem.',
    givens: [u],
  },
  distance: {
    symbols: 'u and v are endpoint coordinates.',
    reason: 'Subtracting the endpoints gives their displacement. Its length is the distance.',
    givens: [u, v],
  },
  angle: {
    symbols: 'u and v are nonzero vectors. θ is their angle.',
    reason: 'The dot product is the product of the lengths times the cosine of the angle.',
    givens: [u, e],
  },
  inner: {
    symbols: 'uᵢ and vᵢ are corresponding components.',
    reason:
      'Each coordinate axis contributes one product because the standard axes are orthonormal.',
    givens: [u, v],
  },
  projection: {
    symbols: 'u is the source vector. v is the nonzero target direction.',
    reason: 'The coefficient makes the difference between u and its projection perpendicular to v.',
    givens: [u, e],
  },
  transform: {
    symbols: 'A is the transformation matrix. v contains the input coordinates.',
    reason:
      'The columns of A are the images of the standard basis. The input coordinates weight those images.',
    givens: [A, v],
  },
  composition: {
    symbols: 'A and B are the matrices for T and S, respectively.',
    reason:
      'Applying B first and then A sends each basis vector to the corresponding column of AB.',
    givens: [A, B],
  },
  rank: {
    symbols: 'A is a matrix. Rank counts pivots and nullity counts free variables.',
    reason: 'Every column corresponds to either a pivot variable or a free variable.',
    givens: [R],
  },
  basis: {
    symbols: 'The columns of P are the new basis. v is given in standard coordinates.',
    reason: 'Solving P c = v gives the weights c required to reconstruct v from the new basis.',
    givens: [P, v],
  },
  characteristic: {
    symbols: 'A is the matrix and λ is a candidate eigenvalue.',
    reason: 'A nonzero eigenvector exists exactly when λI − A is singular.',
    givens: [A],
  },
  eigenvector: {
    symbols: 'v is a nonzero eigenvector. λ is its scale factor.',
    reason: 'The null space of A − λI contains the directions that A scales by λ.',
    givens: [A],
  },
  diagonal: {
    symbols: 'P has eigenvectors in its columns. D has their eigenvalues on the diagonal.',
    reason:
      'A acts separately on every vector of an independent eigenbasis, so its matrix in that basis is diagonal.',
    givens: [A],
  },
  gram: {
    symbols: 'vⱼ is the next input column and qᵢ are the orthogonal directions already found.',
    reason:
      'Subtracting each projection removes the component along that direction, leaving an orthogonal residual.',
    givens: [P],
  },
  leastSquares: {
    symbols:
      'A contains model columns, b contains observations, and x̂ is the fitted coefficient vector.',
    reason:
      'At a best fit the residual is perpendicular to every model column. This gives the normal equations.',
    givens: [C, b],
  },
}

const operationNotes: Partial<
  Record<
    Operation,
    Note & {
      notation: string
      description: string
      expression?: string
    }
  >
> = {
  expression: {
    notation: '2u − v',
    description: 'Combine several operations in one equation with named objects.',
    symbols: 'u and v are vectors with matching dimensions.',
    reason: 'Parentheses control grouping. Multiplication happens before subtraction.',
    givens: [u, v],
    expression: '2 * u - v',
  },
  scale: {
    notation: 'ku = (ku₁, ku₂, …)',
    description: 'Stretch, shrink, or reverse a vector or matrix using one multiplier.',
    symbols: 'k is a scalar. u is the vector being scaled.',
    reason: 'The same multiplier applies to every entry.',
    givens: [scalar('k', '-2'), u],
  },
  divide: {
    notation: 'u/k = (1/k)u',
    description: 'Divide each entry by the same nonzero scalar.',
    symbols: 'u is the input vector. k is a nonzero scalar.',
    reason: 'Division by a nonzero scalar is scaling by its reciprocal.',
    givens: [u, scalar('k', '2')],
  },
  power: {
    notation: 'A² = AA',
    description: 'Apply the same square-matrix transformation repeatedly.',
    symbols:
      'A is a square matrix. The exponent counts repeated applications for positive integers.',
    reason: 'A matrix power composes the transformation with itself.',
    givens: [A, scalar('n', '2')],
  },
  squareRoot: {
    notation: '√x = y, where y ≥ 0 and y² = x',
    description: 'Find the nonnegative square root of a real number.',
    symbols: 'x is a nonnegative scalar. y is the principal square root.',
    reason:
      'Extract square factors to simplify the exact result before making a decimal approximation.',
    givens: [scalar('x', '18')],
  },
  hadamard: {
    notation: '(u ⊙ v)ᵢ = uᵢvᵢ',
    description: 'Multiply matching entries to apply independent coordinate weights.',
    symbols: 'u and v have the same shape. The index i selects matching entries.',
    reason: 'Each output entry depends on just one pair of input entries.',
    givens: [u, v],
  },
  cross: {
    notation: 'u × v = (u₂v₃ − u₃v₂, u₃v₁ − u₁v₃, u₁v₂ − u₂v₁)',
    description: 'Find a perpendicular direction in three dimensions.',
    symbols: 'u and v are 3D vectors. Their ordered pair sets the orientation.',
    reason: 'The result follows the right-hand rule and its length is the parallelogram area.',
    givens: [vector('u', '2', '0', '1'), vector('v', '1', '3', '0')],
  },
  normalize: {
    notation: 'û = u / ‖u‖',
    description: 'Turn a nonzero vector into a unit vector with the same direction.',
    symbols: 'u is the input vector and ‖u‖ is its length.',
    reason: 'Dividing by the original length makes the result one unit long.',
    givens: [u],
  },
  transpose: {
    notation: '(Aᵀ)ᵢⱼ = Aⱼᵢ',
    description: 'Swap rows and columns to change how the entries are arranged.',
    symbols: 'A is the input matrix and i, j are row and column indices.',
    reason: 'The graph shows each original row becoming a column vector of Aᵀ.',
    givens: [C],
  },
  determinant: {
    notation: 'det([a, b; c, d]) = ad − bc',
    description: 'Measure how a square matrix scales signed area in 2D or signed volume in 3D.',
    symbols: 'a, b, c, and d are the entries of a 2 × 2 matrix.',
    reason: 'A negative determinant reverses orientation. Zero means the shape collapses.',
    givens: [B],
  },
  ref: {
    notation: 'A → REF(A)',
    description: 'Use row operations to make pivots visible and solve systems by substitution.',
    symbols: 'A is the input matrix. A pivot is the first nonzero entry in an echelon row.',
    reason: 'Eliminate entries below each pivot. Move each successive pivot farther to the right.',
    givens: [matrix('A', ['2', '1', '3'], ['4', '3', '7'])],
  },
  rref: {
    notation: 'A → RREF(A)',
    description: 'Reduce a matrix until each pivot column shows its leading entry explicitly.',
    symbols: 'A is the input matrix. Each pivot is scaled to one.',
    reason: 'Clear entries both above and below each pivot. The resulting reduced form is unique.',
    givens: [matrix('A', ['2', '1', '3'], ['4', '3', '7'])],
  },
  inverse: {
    notation: 'AA⁻¹ = A⁻¹A = I',
    description: 'Find the matrix that reverses an invertible linear transformation.',
    symbols: 'A is an invertible square matrix. I is the identity.',
    reason:
      'Apply the same row operations to A and I until A becomes I. The other block becomes A⁻¹.',
    givens: [A],
  },
  eigenvalues: {
    notation: 'det(λI − A) = 0',
    description: 'Find the scale factors of directions preserved by the matrix.',
    symbols: 'A is a 2 × 2 matrix in this example. λ is a candidate scale factor.',
    reason: 'A root makes λI − A singular, so a nonzero eigenvector exists.',
    givens: [A],
  },
}

export function formulaExample(id: string) {
  const operation = operations.find((item) => id === 'operation:' + item.id)
  const formula =
    formulas.find((item) => item.id === id) ?? formulas.find((item) => item.op === operation?.id)
  const fallback = operation && operationNotes[operation.id]
  const note = fallback ?? (formula && notes[formula.id])
  const op = operation?.id ?? formula?.op
  if (!note || !op) return
  const title = operation?.label ?? formula!.title
  const workspace: Workspace = {
    id: 'explain-' + id,
    title,
    objects: structuredClone(note.givens),
    equations: [
      {
        name: 'r',
        op,
        a: fallback?.expression ?? note.givens[0].name,
        b: note.givens[1]?.name ?? '',
        c: note.givens[2]?.name,
        formulaId: fallback ? undefined : formula?.id,
      },
    ],
  }
  return {
    title,
    notation: fallback?.notation ?? formula!.notation,
    description: fallback?.description ?? formula!.description,
    note,
    workspace,
  }
}
