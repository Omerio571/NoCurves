import { Fraction, parseCell } from '../arithmetic.ts'
import { evaluate } from '../evaluation.ts'
import { reduceRows } from '../matrixAlgorithms.ts'
import type { AnswerFormat, AnswerGrid, Question } from './model.ts'
import { evaluateExpression } from '../workspaceExpression.ts'
import { scalarApproximation } from '../scalarExpressions.ts'
import type { Value } from '../mathObjects.ts'

const tolerance = 1e-6
const near = (a: Fraction, b: Fraction) => {
  if (!a.sub(b).n) return true
  const x = a.toNumber(),
    y = b.toNumber()
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Math.abs(x - y) <= tolerance * Math.max(1, Math.abs(y))
  )
}
const exact = (a: Fraction, b: Fraction) => a.sub(b).n === 0n
const rank = (cells: Fraction[][]) => reduceRows(cells, cells[0].length).rank

// Decimal answers opt into a numerical comparison. Fractions and integer expressions stay exact.
function containsDecimal(source: AnswerGrid) {
  return source.flat().some((value) => /(?:\d+\.\d*|\.\d+)/.test(value))
}

export function equivalentAnswer(
  format: AnswerFormat,
  input: AnswerGrid,
  expected: AnswerGrid,
  resolver?: (name: string) => Fraction,
  approximate = false,
): boolean {
  const isSet = format === 'Unordered set'
  const entered = isSet ? [input.flat().filter((value) => value.trim())] : input
  const goal = isSet ? [expected.flat().filter((value) => value.trim())] : expected
  const a = entered.map((row) => row.map((value) => parseCell(value, resolver)))
  const b = goal.map((row) => row.map((value) => parseCell(value, resolver)))
  const equal = approximate || containsDecimal(entered) ? near : exact
  if (!a.length || a.length !== b.length) return false
  if (isSet) {
    const unique = (values: Fraction[]) =>
      values.filter((value, index) => values.findIndex((item) => equal(item, value)) === index)
    const supplied = unique(a[0]),
      target = unique(b[0])
    return (
      supplied.length === target.length &&
      supplied.every((value) => target.some((item) => equal(value, item))) &&
      target.every((value) => supplied.some((item) => equal(value, item)))
    )
  }
  if (format === 'Eigenvector') {
    if (a.some((row) => row.length !== 1) || a.every((row) => !row[0].n)) return false
    const dimension = b[0].length
    if (rank(b) !== dimension) return false
    if (dimension > 1) {
      const combined = b.map((row, i) => [...row, ...a[i]])
      if (equal === exact) return rank(combined) === dimension
      const reduction = reduceRows(combined, dimension).cells
      return reduction.every(
        (row) =>
          row.slice(0, dimension).some((value) => value.n) ||
          near(row[dimension], new Fraction(0n)),
      )
    }
    const pivot = b.findIndex((row) => row[0].n !== 0n)
    if (pivot < 0 || !a[pivot][0].n) return false
    const scale = a[pivot][0].div(b[pivot][0])
    return a.every((row, i) => equal(row[0], b[i][0].mul(scale)))
  }
  if (a.some((row, i) => row.length !== b[i].length)) return false
  if (format === 'Basis') {
    const columns = b[0].length
    if (equal === exact) {
      return (
        rank(a) === columns &&
        rank(b) === columns &&
        rank(a.map((row, i) => [...row, ...b[i]])) === columns
      )
    }
    // RREF on the transpose compares the column subspaces independently of basis order.
    const canonical = (cells: Fraction[][]) =>
      reduceRows(
        cells[0].map((_, j) => cells.map((row) => row[j])),
        cells.length,
      ).cells
    return (
      rank(a) === columns &&
      rank(b) === columns &&
      canonical(a).every((row, i) => row.every((value, j) => near(value, canonical(b)[i][j])))
    )
  }
  return a.every((row, i) => row.every((value, j) => equal(value, b[i][j])))
}

export function grade(
  question: Question,
  answer: AnswerGrid | number,
): 'correct' | 'incorrect' | 'invalid' | 'ungraded' {
  if (question.type !== 'Written') {
    if (question.correct === undefined) return 'ungraded'
    if (typeof answer !== 'number' || answer < 0) return 'invalid'
    return answer === question.correct ? 'correct' : 'incorrect'
  }
  if (!question.expected && !question.orthogonalTo) return 'ungraded'
  if (typeof answer === 'number') return 'invalid'
  const values = evaluate(question.givens, question.equations).values
  try {
    if (question.orthogonalTo) {
      const target = values.get(question.orthogonalTo)
      if (target?.kind !== 'vector' || target.exact || target.cells.every((row) => !row[0].n))
        return 'invalid'
      if (target.cells.length !== answer.length || answer.some((row) => row.length !== 1))
        return 'incorrect'
      const entries = answer.map((row) => parseCell(row[0]))
      if (entries.every((entry) => entry.n === 0n)) return 'incorrect'
      const product = entries.reduce(
        (total, entry, i) => total.add(entry.mul(target.cells[i][0])),
        new Fraction(0n),
      )
      return (containsDecimal(answer) ? near(product, new Fraction(0n)) : !product.n)
        ? 'correct'
        : 'incorrect'
    }
    if (!question.expected) return 'ungraded'
    if (question.format === 'Number or expression') {
      const read = (source: string) =>
        evaluateExpression(source, (name) => {
          const value = values.get(name)
          if (!value) throw Error('Define the scalar first.')
          return value
        }).value
      const actual = read(answer[0][0]),
        expected = read(question.expected.cells[0][0])
      if (actual.kind !== 'scalar' || expected.kind !== 'scalar') return 'invalid'
      if (actual.exact || expected.exact) {
        const a = scalarApproximation(actual),
          b = scalarApproximation(expected)
        if (a === undefined || b === undefined || !Number.isFinite(a) || !Number.isFinite(b))
          return 'invalid'
        return Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b)) ? 'correct' : 'incorrect'
      }
      const equal = question.expected.approximate || containsDecimal(answer) ? near : exact
      return equal(actual.cells[0][0], expected.cells[0][0]) ? 'correct' : 'incorrect'
    }
    const valid = equivalentAnswer(
      question.format,
      answer,
      question.expected.cells,
      (name) => {
        const value = values.get(name)
        if (value?.kind !== 'scalar' || value.exact) throw Error('Use a defined rational scalar.')
        return value.cells[0][0]
      },
      question.expected.approximate,
    )
    return valid ? 'correct' : 'incorrect'
  } catch {
    return 'invalid'
  }
}

export function gradeWorkspaceValue(question: Question, value: Value): ReturnType<typeof grade> {
  if (!question.expected && !question.orthogonalTo) return 'ungraded'
  const kind =
    question.format === 'Number or expression'
      ? 'scalar'
      : question.format === 'Vector' || question.format === 'Eigenvector'
        ? 'vector'
        : 'matrix'
  if (question.format !== 'Unordered set' && value.kind !== kind) return 'incorrect'
  const cells = value.cells.map((row) => row.map(String))
  if (
    !value.exact ||
    question.orthogonalTo ||
    question.format === 'Eigenvector' ||
    question.format === 'Basis'
  )
    return grade(question, cells)
  if (question.format === 'Unordered set' || !question.expected) return 'invalid'
  const expected = question.expected.cells
  if (cells.length !== expected.length || cells.some((row, i) => row.length !== expected[i].length))
    return 'incorrect'
  const values = evaluate(question.givens, question.equations).values
  try {
    const factor =
      value.exact.type === 'root-denominator' ? Math.sqrt(value.exact.radicand.toNumber()) : 1
    return expected.every((row, i) =>
      row.every((entry, j) => {
        const parsed = evaluateExpression(entry, (name) => {
          const listed = values.get(name)
          if (!listed) throw Error('Unknown reference.')
          return listed
        }).value
        if (parsed.kind !== 'scalar') return false
        const target = scalarApproximation(parsed)
        const actual =
          value.kind === 'scalar'
            ? scalarApproximation(value)
            : value.cells[i][j].toNumber() / factor
        return (
          target !== undefined &&
          actual !== undefined &&
          Number.isFinite(actual) &&
          Number.isFinite(target) &&
          Math.abs(actual - target) <= tolerance * Math.max(1, Math.abs(target))
        )
      }),
    )
      ? 'correct'
      : 'incorrect'
  } catch {
    return 'invalid'
  }
}
