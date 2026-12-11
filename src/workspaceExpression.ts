import { Fraction, parseFraction } from './arithmetic.ts'
import { parseExpression } from './expressionSyntax.ts'
import { calculate } from './operations.ts'
import { operationValuesNotation } from './calculationSteps.ts'
import { operationRule } from './operationRules.ts'
import type { Kind, Operation, Step, Value } from './mathObjects.ts'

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
    if (cells.length > 3 || cells.some((row) => row.length !== cells[0].length))
      throw Error('Enter up to three rows of equal length.')
    return { kind, cells }
  }
  if (rows.length > 3 || rows[0].length > 3 || rows.some((row) => row.length !== rows[0].length)) {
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
  const value = parseExpression(source, {
    number: (raw) => scalar(parseFraction(raw)),
    name: resolve,
    negative: (entry) => operation('multiply', scalar(new Fraction(-1n)), entry),
    binary: (symbol, a, b) => operation(operators[symbol], a, b),
    root: (entry) => operation('squareRoot', entry),
    literal: fromLiteral,
  })
  return {
    value,
    steps: steps.map((step, i) =>
      i === steps.length - 1 || step.stage !== 'result' ? step : { ...step, stage: undefined },
    ),
  }
}

export function ensureOperand(value: Value, kinds: Kind[], position: string) {
  if (!kinds.includes(value.kind))
    throw Error('Choose a ' + kinds.join(' or ') + ' for the ' + position + ' operand.')
  return value
}
