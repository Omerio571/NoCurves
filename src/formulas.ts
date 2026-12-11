import type { Kind, Operation } from './mathObjects.ts'

type Formula = {
  id: string
  title: string
  topic: string
  notation: string
  description: string
  op: Operation
  inputs?: Kind[][]
}

export const formulas: Formula[] = [
  {
    id: 'weighted',
    title: 'Weighted inner product',
    topic: 'Vector geometry',
    notation: '⟨u, v⟩W = uᵀWv',
    description: 'Measure the inner product under a symmetric positive-definite weight matrix.',
    op: 'weightedDot',
  },
  {
    id: 'addition',
    title: 'Vector addition',
    topic: 'Vector geometry',
    notation: '(u + v)ᵢ = uᵢ + vᵢ',
    description: 'Combine two displacements by adding corresponding components.',
    op: 'add',
    inputs: [['vector'], ['vector']],
  },
  {
    id: 'subtraction',
    title: 'Vector subtraction',
    topic: 'Vector geometry',
    notation: 'u − v = u + (−v)',
    description: 'Find the displacement from the tip of v to the tip of u.',
    op: 'subtract',
    inputs: [['vector'], ['vector']],
  },
  {
    id: 'norm',
    title: 'Vector magnitude',
    topic: 'Vector geometry',
    notation: '‖v‖ = √(v · v)',
    description: 'Find the Euclidean length of a vector.',
    op: 'magnitude',
  },
  {
    id: 'distance',
    title: 'Distance between vectors',
    topic: 'Vector geometry',
    notation: 'd(u, v) = ‖u − v‖',
    description: 'Measure the distance between two vector endpoints.',
    op: 'distance',
  },
  {
    id: 'angle',
    title: 'Angle between vectors',
    topic: 'Vector geometry',
    notation: 'θ = arccos((u · v) / (‖u‖‖v‖))',
    description: 'Measure the angle between two nonzero vectors.',
    op: 'angle',
  },
  {
    id: 'inner',
    title: 'Inner product',
    topic: 'Vector geometry',
    notation: '⟨u, v⟩ = Σ uᵢvᵢ',
    description: 'Compute the Euclidean inner product in standard coordinates.',
    op: 'dot',
  },
  {
    id: 'projection',
    title: 'Orthogonal projection',
    topic: 'Vector geometry',
    notation: 'projᵥ u = ((u · v) / (v · v)) v',
    description: 'Find the component of u along a nonzero direction v.',
    op: 'project',
  },
  {
    id: 'transform',
    title: 'Linear transformation',
    topic: 'Linear maps',
    notation: 'T(v) = Av',
    description: 'Apply a matrix to a vector in standard coordinates.',
    op: 'multiply',
    inputs: [['matrix'], ['vector']],
  },
  {
    id: 'composition',
    title: 'Composition of transformations',
    topic: 'Linear maps',
    notation: '(T ∘ S)(v) = ABv',
    description: 'Combine two linear maps. The right-hand map acts first.',
    op: 'multiply',
    inputs: [['matrix'], ['matrix']],
  },
  {
    id: 'rank',
    title: 'Rank-nullity theorem',
    topic: 'Linear maps',
    notation: 'rank(A) + nullity(A) = columns(A)',
    description: 'Read the number of pivots and free variables as a pair.',
    op: 'rankNullity',
  },
  {
    id: 'basis',
    title: 'Change of basis',
    topic: 'Linear maps',
    notation: '[v]ᵦ = P⁻¹v',
    description: 'Express a vector in the basis given by the columns of P.',
    op: 'changeBasis',
  },
  {
    id: 'characteristic',
    title: 'Characteristic equation',
    topic: 'Eigenvalues',
    notation: 'det(λI − A) = 0',
    description: 'Find the coefficients of the characteristic polynomial of a 2 × 2 matrix.',
    op: 'characteristic',
  },
  {
    id: 'eigenvector',
    title: 'Eigenvalue and eigenvector equation',
    topic: 'Eigenvalues',
    notation: 'Av = λv',
    description: 'Find eigenspace bases for a 2 × 2 matrix with real rational eigenvalues.',
    op: 'eigenvectors',
  },
  {
    id: 'diagonal',
    title: 'Diagonalization',
    topic: 'Eigenvalues',
    notation: 'D = P⁻¹AP',
    description:
      'Express a diagonalizable 2 × 2 matrix in an eigenvector basis when its eigenvalues are rational.',
    op: 'diagonalize',
  },
  {
    id: 'gram',
    title: 'Gram–Schmidt process',
    topic: 'Orthogonality',
    notation: 'qⱼ = vⱼ − Σ projᵩᵢ(vⱼ)',
    description: 'Convert the columns to an orthogonal basis for their span.',
    op: 'gramSchmidt',
  },
  {
    id: 'leastSquares',
    title: 'Least squares',
    topic: 'Orthogonality',
    notation: '(AᵀA)x̂ = Aᵀb',
    description: 'Find the unique best fit for a matrix with independent columns.',
    op: 'leastSquares',
  },
]
