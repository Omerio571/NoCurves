import { operations } from '../operationDefinitions.ts'
import type { Question } from './model.ts'

export const operationDefinitionsById = new Map(operations.map((item) => [item.id, item]))

export function nextAvailableName(
  candidates: string[],
  question: Pick<Question, 'givens' | 'equations'>,
) {
  const used = new Set([...question.givens, ...question.equations].map((item) => item.name))
  const free = candidates.find((name) => !used.has(name))
  if (free) return free
  let number = 1
  while (used.has(candidates[0] + number)) number++
  return candidates[0] + number
}
