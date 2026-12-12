import { Fraction, parseFraction, sum } from './arithmetic.ts'
import { parseExpression } from './expressionSyntax.ts'
import { calculate } from './operations.ts'
import { operationValuesNotation } from './calculationSteps.ts'
import { operationRule } from './operationRules.ts'
import type { Kind, Operation, Step, Value } from './mathObjects.ts'
import { mathDisplay } from './config/math.ts'
import { scalarApproximation, scalarNotation } from './scalarExpressions.ts'

const callable = {
  det: 'determinant',
  inv: 'inverse',
  norm: 'magnitude',
  dot: 'dot',
  cross: 'cross',
} as const
const scalarFunctions: Record<string, (value: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  abs: Math.abs,
}
const functions = new Set([...Object.keys(callable), ...Object.keys(scalarFunctions), 'tr'])

const scalar = (value: Fraction): Value => ({ kind: 'scalar', cells: [[value]] })
const operators = {
  '+': 'add',
  '-': 'subtract',
  '*': 'multiply',
  '/': 'divide',
  '^': 'power',
} satisfies Record<string, Operation>

function fromLiteral(kind: 'vector' | 'matrix', rows: Value[][]): Value {
  if (
    kind === 'matrix' &&
    rows.length === 1 &&
    rows[0].every((value) => value.kind === 'matrix' && value.cells.length === 1)
  ) {
    const cells = rows[0].map((value) => value.cells[0])
    if (
      cells.length > mathDisplay.maxDimension ||
      cells.some((row) => row.length !== cells[0].length)
    )
      throw Error('Enter up to three rows of equal length.')
    return { kind, cells }
  }
  if (
    rows.length > mathDisplay.maxDimension ||
    rows[0].length > mathDisplay.maxDimension ||
    rows.some((row) => row.length !== rows[0].length)
  ) {
    throw Error('Use up to three equal-sized rows or vector components, and at most three columns.')
  }
  if (rows.some((row) => row.some((value) => value.kind !== 'scalar' || value.exact))) {
    throw Error('Enter rational scalar entries in a vector or matrix.')
  }
  return { kind, cells: rows.map((row) => row.map((value) => value.cells[0][0])) }
}

export function evaluateExpression(source: string, resolve: (name: string) => Value) {
  const steps: Step[] = []
  function operation(op: Operation, a: Value, b?: Value) {
    const result = calculate(op, a, b)
    const operands = b ? [a, b] : [a]
    steps.push(
      ...result.steps.map((step) => ({
        ...step,
        operands,
        rule: step.rule ?? operationRule(op, operands),
        substitution: step.substitution ?? step.formula ?? operationValuesNotation(op, operands),
        scalar: step.stage === 'result' && result.value.kind === 'scalar',
      })),
    )
    return result.value
  }
  const value = parseExpression<Value>(source, {
    number: (raw) => scalar(parseFraction(raw)),
    name: resolve,
    negative: (entry) => operation('multiply', scalar(new Fraction(-1n)), entry),
    binary: (symbol, a, b) => operation(operators[symbol], a, b),
    root: (entry) => operation('squareRoot', entry),
    literal: fromLiteral,
    implicitProduct: true,
    transpose: (entry) =>
      operation('transpose', entry.kind === 'vector' ? { ...entry, kind: 'matrix' } : entry),
    functions,
    call(name, args) {
      const [input, second] = args
      if (args.length !== (name === 'dot' || name === 'cross' ? 2 : 1))
        throw Error('Check the number of inputs for ' + name + '.')
      if (name in callable) return operation(callable[name as keyof typeof callable], input, second)
      if (name === 'tr') {
        if (input.kind !== 'matrix' || input.cells.length !== input.cells[0].length)
          throw Error('Trace requires a square matrix.')
        return scalar(sum(input.cells.map((row, index) => row[index])))
      }
      ensureOperand(input, ['scalar'], name)
      if (name === 'abs' && !input.exact) {
        const entry = input.cells[0][0]
        return scalar(entry.n < 0n ? entry.neg() : entry)
      }
      const approximate = scalarApproximation(input)
      const numeric = approximate === undefined ? undefined : scalarFunctions[name](approximate)
      return {
        ...scalar(new Fraction(0n)),
        exact: {
          type: 'expression',
          text:
            name === 'abs'
              ? '|' + scalarNotation(input) + '|'
              : name + '(' + scalarNotation(input) + ')',
          numeric,
          approximation:
            numeric !== undefined && Number.isFinite(numeric)
              ? Number(numeric.toPrecision(9)).toString()
              : undefined,
        },
      }
    },
  })
  return {
    value,
    steps: steps.map((step, i) =>
      i === steps.length - 1 || step.stage !== 'result' ? step : { ...step, stage: undefined },
    ),
  }
}

export function evaluateWorkspaceEquation(source: string, resolve: (name: string) => Value) {
  const [left, right, ...extra] = source.split('=')
  if (right === undefined) return evaluateExpression(source, resolve)
  if (extra.length || !left.trim() || !right.trim())
    throw Error('Enter one equals sign with an expression on each side.')
  const calculation = evaluateExpression(`(${left}) - (${right})`, resolve)
  const result = calculation.steps.at(-1)
  if (result) {
    result.text =
      'The equation holds for these inputs when the left side minus the right side is zero.'
    result.rule = 'Difference = left side − right side'
  }
  return calculation
}

export function ensureOperand(value: Value, kinds: Kind[], position: string) {
  if (!kinds.includes(value.kind))
    throw Error('Choose a ' + kinds.join(' or ') + ' for the ' + position + ' operand.')
  return value
}
