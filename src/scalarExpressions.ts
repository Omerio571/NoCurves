import { Fraction, one, rationalRoot, zero } from './arithmetic.ts'
import type { Operation, Value } from './mathObjects.ts'

export function scalarApproximation(value: Value) {
  if (value.exact?.type === 'root') return Math.sqrt(value.exact.radicand.toNumber())
  if (value.exact?.type === 'root-denominator')
    return value.cells[0][0].toNumber() / Math.sqrt(value.exact.radicand.toNumber())
  if (value.exact?.type === 'expression') return value.exact.numeric
  return value.cells[0][0].toNumber()
}

export function scalarNotation(value: Value) {
  if (value.exact?.type === 'root') return '√(' + value.exact.radicand + ')'
  if (value.exact?.type === 'root-denominator')
    return value.cells[0][0] + ' / √(' + value.exact.radicand + ')'
  if (value.exact?.type === 'expression') return value.exact.text
  return value.cells[0][0].toString()
}

export function radicalFactor(value: Value): { value: Value; radicand: Fraction } | undefined {
  if (value.exact?.type === 'expression') return undefined
  if (!value.exact) return { value, radicand: one }
  const radicand = value.exact.radicand
  return {
    value: { kind: value.kind, cells: value.exact.type === 'root' ? [[radicand]] : value.cells },
    radicand,
  }
}

export function applyRadicalFactor(value: Value, radicand: Fraction): Value {
  if (value.exact) throw Error('This calculation has more than one exact factor.')
  if (value.cells.every((row) => row.every((cell) => !cell.n))) return value
  const denominator = rationalRoot(radicand)
  if (denominator)
    return {
      kind: value.kind,
      cells: value.cells.map((row) => row.map((cell) => cell.div(denominator))),
    }
  return { ...value, exact: { type: 'root-denominator', radicand } }
}

export function symbolicScalar(op: Operation, a: Value, b?: Value): Value | undefined {
  if (a.kind !== 'scalar' || (b && b.kind !== 'scalar')) return
  const left = scalarNotation(a),
    right = b ? scalarNotation(b) : ''
  const x = scalarApproximation(a),
    y = b ? scalarApproximation(b) : undefined
  function expression(text: string, numeric?: number): Value {
    return {
      kind: 'scalar',
      cells: [[zero]],
      exact: {
        type: 'expression',
        text,
        numeric,
        approximation:
          numeric !== undefined && Number.isFinite(numeric)
            ? Number(numeric.toPrecision(9)).toString()
            : undefined,
      },
    }
  }
  if (op === 'squareRoot') {
    if (x !== undefined && x < 0) throw Error('A negative number has no real square root.')
    return expression('√(' + left + ')', x === undefined ? undefined : Math.sqrt(x))
  }
  if (!b) return
  if (op === 'subtract' && left === right) return { kind: 'scalar', cells: [[zero]] }
  if (op === 'multiply' || op === 'scale')
    return expression(
      '(' + left + ') × (' + right + ')',
      x !== undefined && y !== undefined ? x * y : undefined,
    )
  if (op === 'add')
    return expression(
      '(' + left + ') + (' + right + ')',
      x !== undefined && y !== undefined ? x + y : undefined,
    )
  if (op === 'subtract')
    return expression(
      '(' + left + ') − (' + right + ')',
      x !== undefined && y !== undefined ? x - y : undefined,
    )
  if (op === 'divide') {
    if (y === 0) throw Error('Division by zero is undefined.')
    return expression(
      '(' + left + ') / (' + right + ')',
      x !== undefined && y !== undefined ? x / y : undefined,
    )
  }
  if (op === 'power' && !b.exact) {
    const power = b.cells[0][0]
    if (power.d !== 1n || power.n < -100n || power.n > 100n)
      throw Error('Use a whole-number exponent from −100 to 100.')
    if (x === 0 && power.n <= 0n) throw Error('Zero to a zero or negative power is undefined.')
    return expression(
      '(' + left + ')^(' + right + ')',
      x === undefined ? undefined : x ** Number(power.n),
    )
  }
}
