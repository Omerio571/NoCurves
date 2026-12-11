export const difficulties = ['Very Easy', 'Easy', 'Medium', 'Hard', 'Very Hard', 'Deadly'] as const
export const officialDistribution = [
  [1, 1, 1],
  [2, 1, 1],
  [2, 2, 1],
  [2, 1, 1],
  [2, 0, 1],
  [1, 0, 0],
] as const

export function migrateDifficulty(value: unknown) {
  if (value === 'Introductory') return 'Easy'
  if (value === 'Intermediate') return 'Medium'
  if (value === 'Challenging') return 'Hard'
  return value
}
