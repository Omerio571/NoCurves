import type { Operation, Value } from './mathObjects.ts'

const rules: Record<Operation, string> = {
  expression: 'Evaluate the expression using the order of operations.',
  weightedDot: '⟨u, v⟩₍W₎ = uᵀ(Wv)',
  add: '(A + B)ᵢⱼ = Aᵢⱼ + Bᵢⱼ',
  subtract: '(A − B)ᵢⱼ = Aᵢⱼ − Bᵢⱼ',
  scale: '(cA)ᵢⱼ = c × Aᵢⱼ',
  multiply: '(AB)ᵢⱼ = row i of A · column j of B',
  divide: '(A ÷ c)ᵢⱼ = Aᵢⱼ ÷ c',
  power: 'A⁰ = I; Aⁿ = Aⁿ⁻¹A for n > 0; A⁻ⁿ = (A⁻¹)ⁿ',
  squareRoot: 'r = √x, so r² = x and r ≥ 0',
  hadamard: '(A ⊙ B)ᵢⱼ = Aᵢⱼ × Bᵢⱼ',
  dot: 'u · v = Σ uᵢvᵢ',
  project: 'projᵥ(u) = ((u · v) / ‖v‖²) × v',
  cross: 'u × v = (u₂v₃ − u₃v₂, u₃v₁ − u₁v₃, u₁v₂ − u₂v₁)',
  magnitude: '‖v‖ = √(v · v) = √(Σ vᵢ²)',
  normalize: 'v̂ = v / ‖v‖',
  distance: 'd(u, v) = ‖u − v‖',
  angle: 'θ = arccos((u · v) / (‖u‖ × ‖v‖))',
  transpose: '(Aᵀ)ᵢⱼ = Aⱼᵢ',
  determinant: 'det(A) = Σ (−1)¹⁺ʲ A₁ⱼ det(M₁ⱼ)',
  ref: 'Use row operations to create pivots and clear the entries below them.',
  rref: 'Make each pivot 1 and clear the entries above and below it.',
  inverse: '[A | I] → [I | A⁻¹]',
  rankNullity: 'rank(A) = number of pivots; nullity(A) = columns(A) − rank(A)',
  changeBasis: 'Pc = v, so c = P⁻¹v',
  gramSchmidt: 'qⱼ = vⱼ − Σ proj(qᵢ, vⱼ), over earlier qᵢ',
  leastSquares: '(AᵀA)x̂ = Aᵀb',
  characteristic: 'p(λ) = det(λI − A)',
  eigenvalues: 'det(λI − A) = 0',
  eigenvectors: '(A − λI)v = 0, with v ≠ 0',
  diagonalize: 'AP = PD, so D = P⁻¹AP',
}

export function operationRule(op: Operation, operands: Value[]) {
  const [left, right] = operands
  if (op === 'multiply' && (left?.kind === 'scalar' || right?.kind === 'scalar'))
    return operationRule('scale', operands)
  if (op === 'multiply' && right?.kind === 'vector') return '(Av)ᵢ = row i of A · v'
  if (op === 'power' && left?.kind === 'scalar')
    return 'x⁰ = 1 for x ≠ 0; xⁿ = xⁿ⁻¹x for n > 0; x⁻ⁿ = 1 / xⁿ'
  if (op === 'determinant' && left?.cells.length === 1) return 'det([a]) = a'
  if (op === 'determinant' && left?.cells.length === 2) return 'det(A) = a₁₁a₂₂ − a₁₂a₂₁'
  if (op === 'add' || op === 'subtract' || op === 'hadamard') {
    const symbol = op === 'add' ? '+' : op === 'subtract' ? '−' : '⊙'
    const arithmetic = op === 'hadamard' ? '×' : symbol
    if (left?.kind === 'vector') return `(u ${symbol} v)ᵢ = uᵢ ${arithmetic} vᵢ`
    if (left?.kind === 'scalar') return `Apply ${arithmetic} to the two scalars.`
  }
  if (op === 'scale' || op === 'divide') {
    const target = op === 'divide' ? left : left?.kind === 'scalar' ? right : left
    if (target?.kind === 'vector') return op === 'divide' ? '(v ÷ c)ᵢ = vᵢ ÷ c' : '(cv)ᵢ = c × vᵢ'
    if (target?.kind === 'scalar') return op === 'divide' ? 'q = x ÷ c, so cq = x' : 'p = c × x'
  }
  return rules[op]
}
