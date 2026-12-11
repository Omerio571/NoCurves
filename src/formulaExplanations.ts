import { formulas } from './formulas.ts'
import type { Question } from './homework/model.ts'
import type { ObjectEntry } from './mathObjects.ts'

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
    symbols: 'v is the vector. ‖v‖ is its length.',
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

export function formulaExample(id: string) {
  const formula = formulas.find((item) => item.id === id)
  const note = notes[id]
  if (!formula || !note) return
  const example: Question = {
    id: 'explain-' + id,
    module: formula.topic,
    section: formula.title,
    difficulty: 'Medium',
    type: 'Written',
    format: 'Number or expression',
    prompt: formula.description,
    hint: '',
    givens: note.givens,
    equations: [
      {
        name: 'r',
        op: formula.op,
        a: note.givens[0].name,
        b: note.givens[1]?.name ?? '',
        c: note.givens[2]?.name,
        formulaId: id,
      },
    ],
    steps: [{ text: note.reason, formula: formula.notation, equation: 'r' }],
  }
  return { formula, note, example }
}
