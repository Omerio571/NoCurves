import type { ConstructionMethod } from '../vectorConstruction.ts'
import type { Equation, ObjectEntry } from '../mathObjects.ts'

export const questionTypes = ['Written', 'Multiple choice', 'True or false'] as const
import { difficulties } from './difficulty.ts'
export { difficulties }
export const answerFormats = [
  'Number or expression',
  'Vector',
  'Matrix',
  'Unordered set',
  'Eigenvector',
  'Basis',
] as const
export type QuestionType = (typeof questionTypes)[number]
export type Difficulty = (typeof difficulties)[number]
export type AnswerFormat = (typeof answerFormats)[number]
export type AnswerGrid = string[][]
export type ExpectedAnswer = { cells: AnswerGrid; approximate?: boolean }
export type Choice = { text: string; explanation: string }
export type Cue = {
  text: string
  formula?: string
  equation?: string
  highlight?: string[]
  construction?: ConstructionMethod
  holdMs?: number
}
export type Question = {
  id: string
  module: string
  section: string
  difficulty: Difficulty
  type: QuestionType
  prompt: string
  givens: ObjectEntry[]
  equations: Equation[]
  format: AnswerFormat
  expected?: ExpectedAnswer
  orthogonalTo?: string
  solutionResult?: string
  choices?: Choice[]
  correct?: number
  hint: string
  progressiveHints?: string[]
  steps: Cue[]
}
export type HomeworkProgress = Record<string, 'attempted' | 'complete'>

export function answerShape(question: Question): AnswerGrid {
  if (question.expected)
    return question.expected.cells.map((row) =>
      question.format === 'Eigenvector' ? [''] : row.map(() => ''),
    )
  if (question.format === 'Vector' || question.format === 'Eigenvector') return [[''], ['']]
  if (question.format === 'Matrix' || question.format === 'Basis')
    return [
      ['', ''],
      ['', ''],
    ]
  return [['']]
}

export function blankQuestion(): Question {
  return {
    id: crypto.randomUUID(),
    module: 'Custom',
    section: 'My questions',
    difficulty: 'Very Easy',
    type: 'Written',
    prompt: '',
    givens: [],
    equations: [],
    format: 'Number or expression',
    hint: '',
    steps: [],
  }
}
