import { constructionMethods } from '../vectorConstruction.ts'
import { migrateDifficulty } from './difficulty.ts'
import { operations, validName } from '../math.ts'
import { formulas } from '../formulas.ts'
import { answerFormats, difficulties, questionTypes } from './model.ts'
import type { Question } from './model.ts'

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown): value is string => typeof value === 'string'
const filled = (value: unknown): value is string => text(value) && Boolean(value.trim())
const grid = (value: unknown, maxColumns = 3): value is string[][] =>
  Array.isArray(value) &&
  value.length >= 1 &&
  value.length <= 3 &&
  value.every(
    (row) =>
      Array.isArray(row) &&
      row.length >= 1 &&
      row.length <= maxColumns &&
      row.length === value[0].length &&
      row.every(text),
  )

export function isQuestion(value: unknown): value is Question {
  if (
    !record(value) ||
    !filled(value.id) ||
    !filled(value.module) ||
    !filled(value.section) ||
    !filled(value.prompt) ||
    !text(value.hint)
  )
    return false
  if (
    !questionTypes.some((type) => type === value.type) ||
    !difficulties.some((level) => level === value.difficulty) ||
    !answerFormats.some((format) => format === value.format)
  )
    return false
  if (
    !Array.isArray(value.givens) ||
    !value.givens.every(
      (given) =>
        record(given) &&
        filled(given.id) &&
        text(given.name) &&
        validName.test(given.name) &&
        grid(given.cells) &&
        (given.kind === 'matrix' ||
          (given.kind === 'vector' && given.cells[0].length === 1) ||
          (given.kind === 'scalar' && given.cells.length === 1 && given.cells[0].length === 1)) &&
        (given.preset === undefined || given.preset === 'identity' || given.preset === 'variable'),
    )
  )
    return false
  if (
    !Array.isArray(value.equations) ||
    !value.equations.every(
      (equation) =>
        record(equation) &&
        text(equation.name) &&
        validName.test(equation.name) &&
        text(equation.a) &&
        text(equation.b) &&
        (equation.c === undefined || text(equation.c)) &&
        operations.some((item) => item.id === equation.op) &&
        (equation.formulaId === undefined ||
          formulas.some((item) => item.id === equation.formulaId && item.op === equation.op)),
    )
  )
    return false
  if (
    !value.givens.every((item) =>
      Object.keys(item).every((key) => ['id', 'name', 'kind', 'cells', 'preset'].includes(key)),
    ) ||
    !value.equations.every((item) =>
      Object.keys(item).every((key) => ['name', 'op', 'a', 'b', 'c', 'formulaId'].includes(key)),
    )
  )
    return false
  const names = [...value.givens, ...value.equations].map((item) => item.name)
  if (
    new Set(names).size !== names.length ||
    new Set(value.givens.map((given) => given.id)).size !== value.givens.length
  )
    return false
  const equationNames = value.equations.map((equation) => equation.name)
  if (
    !Array.isArray(value.steps) ||
    !value.steps.every(
      (step) =>
        record(step) &&
        (filled(step.text) || (step.equation !== undefined && text(step.text))) &&
        Object.keys(step).every((key) =>
          ['text', 'formula', 'equation', 'highlight', 'construction', 'holdMs'].includes(key),
        ) &&
        (step.construction === undefined ||
          (step.equation !== undefined &&
            constructionMethods.some(([id]) => id === step.construction))) &&
        (step.holdMs === undefined ||
          (typeof step.holdMs === 'number' &&
            Number.isInteger(step.holdMs) &&
            step.holdMs >= 250 &&
            step.holdMs <= 30000)) &&
        (step.formula === undefined || text(step.formula)) &&
        (step.equation === undefined || equationNames.includes(step.equation)) &&
        (step.highlight === undefined ||
          (Array.isArray(step.highlight) && step.highlight.every((name) => names.includes(name)))),
    )
  )
    return false
  if (
    value.progressiveHints !== undefined &&
    (!Array.isArray(value.progressiveHints) || !value.progressiveHints.every(filled))
  )
    return false
  if (
    value.orthogonalTo !== undefined &&
    (value.type !== 'Written' ||
      value.format !== 'Vector' ||
      !value.givens.some((item) => item.kind === 'vector' && item.name === value.orthogonalTo))
  )
    return false
  if (value.expected !== undefined) {
    if (
      !record(value.expected) ||
      !grid(value.expected.cells, value.format === 'Unordered set' ? 30 : 3) ||
      !value.expected.cells.every((row) => row.every(filled)) ||
      (value.expected.approximate !== undefined && typeof value.expected.approximate !== 'boolean')
    )
      return false
    const { cells } = value.expected
    if (
      ['Number or expression', 'Unordered set'].includes(String(value.format)) &&
      cells.length !== 1
    )
      return false
    if (['Number or expression', 'Vector'].includes(String(value.format)) && cells[0].length !== 1)
      return false
    if (
      (value.format === 'Basis' || value.format === 'Eigenvector') &&
      cells[0].length > cells.length
    )
      return false
  }
  if (value.type === 'Multiple choice') {
    if (
      !Array.isArray(value.choices) ||
      value.choices.length < 2 ||
      !value.choices.every(
        (choice) => record(choice) && filled(choice.text) && text(choice.explanation),
      )
    )
      return false
    if (
      new Set(value.choices.map((choice) => choice.text.trim().toLowerCase())).size !==
      value.choices.length
    )
      return false
  }
  if (value.type !== 'Written' && value.correct !== undefined) {
    const extent = value.type === 'True or false' ? 2 : (value.choices as unknown[]).length
    if (
      typeof value.correct !== 'number' ||
      !Number.isInteger(value.correct) ||
      value.correct < 0 ||
      value.correct >= extent
    )
      return false
  }
  return true
}

export function importQuestion(source: string): Question {
  const raw: unknown = JSON.parse(source)
  const item = record(raw) ? { ...raw, difficulty: migrateDifficulty(raw.difficulty) } : raw
  if (!isQuestion(item))
    throw Error(
      'Choose a No Curves question file with valid givens, answer fields and demonstration steps.',
    )
  return { ...item, id: crypto.randomUUID() }
}

export function exportQuestion(question: Question) {
  return JSON.stringify(question, null, 2) + '\n'
}
