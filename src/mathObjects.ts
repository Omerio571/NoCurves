import type { Fraction } from './arithmetic.ts'
import type { VectorVisual } from './vectorConstruction.ts'

export type Kind = 'scalar' | 'vector' | 'matrix'
export type ObjectEntry = {
  id: string
  name: string
  kind: Kind
  cells: string[][]
  preset?: 'variable' | 'identity'
  hidden?: boolean
}
export type Operation =
  | 'add'
  | 'subtract'
  | 'scale'
  | 'dot'
  | 'multiply'
  | 'transpose'
  | 'determinant'
  | 'ref'
  | 'rref'
  | 'inverse'
  | 'project'
  | 'eigenvalues'
  | 'eigenvectors'
  | 'diagonalize'
  | 'cross'
  | 'magnitude'
  | 'normalize'
  | 'distance'
  | 'angle'
  | 'characteristic'
  | 'rankNullity'
  | 'changeBasis'
  | 'gramSchmidt'
  | 'leastSquares'
  | 'divide'
  | 'power'
  | 'squareRoot'
  | 'hadamard'
  | 'expression'
  | 'weightedDot'
export type Equation = {
  op: Operation
  a: string
  b: string
  c?: string
  name: string
  formulaId?: string
  hidden?: boolean
}
export type ExactDisplay =
  | { type: 'root'; radicand: Fraction }
  | { type: 'root-denominator'; radicand: Fraction }
  | { type: 'expression'; text: string; approximation?: string; numeric?: number }
export type Value = { kind: Kind; cells: Fraction[][]; exact?: ExactDisplay }
export type Step = {
  arrows?: { label: string; end: Fraction[]; start?: Fraction[]; scalar?: boolean }[]
  staggerArrows?: boolean
  visual?: VectorVisual
  text: string
  formula?: string
  rule?: string
  substitution?: string
  working?: { label: string; equation: string }[]
  workingResultLabel?: string
  scalar?: boolean
  inputPresentation?: 'general' | 'substituted'
  cells?: Fraction[][]
  exact?: ExactDisplay
  active?: number[]
  operandFocus?: { operand: number; row?: number; column?: number }[]
  phase?: string
  operands?: Value[]
  stage?: 'inputs' | 'translate' | 'result'
}
