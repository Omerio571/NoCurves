import { parseExpression } from './expressionSyntax.ts'
export { validName } from './expressionSyntax.ts'

function gcd(a: bigint, b: bigint): bigint {
  while (b !== 0n) [a, b] = [b, a % b]
  return a < 0n ? -a : a
}
export class Fraction {
  readonly n: bigint
  readonly d: bigint
  constructor(n: bigint, d = 1n) {
    if (d === 0n) throw Error('Division by zero is undefined.')
    const divisor = gcd(n, d) * (d < 0n ? -1n : 1n)
    this.n = n / divisor
    this.d = d / divisor
  }
  add(b: Fraction) {
    return new Fraction(this.n * b.d + b.n * this.d, this.d * b.d)
  }
  sub(b: Fraction) {
    return new Fraction(this.n * b.d - b.n * this.d, this.d * b.d)
  }
  mul(b: Fraction) {
    return new Fraction(this.n * b.n, this.d * b.d)
  }
  div(b: Fraction) {
    return new Fraction(this.n * b.d, this.d * b.n)
  }
  neg() {
    return new Fraction(-this.n, this.d)
  }
  toString() {
    return this.d === 1n ? String(this.n) : this.n + '/' + this.d
  }
  toNumber() {
    return Number(this.n) / Number(this.d)
  }
}
export const zero = new Fraction(0n)
export const one = new Fraction(1n)
export const sum = (xs: Fraction[]) => xs.reduce((a, b) => a.add(b), zero)

export function parseFraction(token: string) {
  const [whole, decimal = ''] = token.split('.')
  return new Fraction(BigInt(whole + decimal), 10n ** BigInt(decimal.length))
}

export function rationalPower(value: Fraction, exponent: Fraction) {
  if (exponent.d !== 1n) throw Error('Use a whole-number exponent or the Square root operation.')
  if (!value.n && exponent.n <= 0n) throw Error('Zero to a zero or negative power is undefined.')
  if (exponent.n > 100n || exponent.n < -100n)
    throw Error('Use a whole-number exponent from −100 to 100.')
  const amount = exponent.n < 0n ? -exponent.n : exponent.n
  return exponent.n < 0n
    ? new Fraction(value.d ** amount, value.n ** amount)
    : new Fraction(value.n ** amount, value.d ** amount)
}

export function parseCell(
  source: string,
  resolve: (name: string) => Fraction = (name) => {
    throw Error('Define the variable ' + name + ' first.')
  },
): Fraction {
  return parseExpression(source, {
    number: parseFraction,
    name: resolve,
    negative: (value) => value.neg(),
    binary: (operator, a, b) => {
      if (operator === '+') return a.add(b)
      if (operator === '-') return a.sub(b)
      if (operator === '*') return a.mul(b)
      if (operator === '/') return a.div(b)
      return rationalPower(a, b)
    },
    root: (value) => {
      if (value.n < 0n) throw Error('A negative number has no real square root.')
      const result = rationalRoot(value)
      if (!result) throw Error('Use a Square root equation to display this irrational result.')
      return result
    },
  })
}

function integerRoot(value: bigint): bigint {
  if (value < 2n) return value
  let root = 1n << BigInt(Math.ceil(value.toString(2).length / 2))
  // Newton's iteration approaches the integer square root from above.
  for (let next = (root + value / root) / 2n; next < root; next = (root + value / root) / 2n)
    root = next
  return root
}

export function rationalRoot(value: Fraction) {
  if (value.n < 0n) return undefined
  const numerator = integerRoot(value.n)
  const denominator = integerRoot(value.d)
  if (numerator * numerator === value.n && denominator * denominator === value.d) {
    return new Fraction(numerator, denominator)
  }
}
