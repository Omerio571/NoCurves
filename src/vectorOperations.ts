import { Fraction, rationalRoot, sum } from './arithmetic.ts'
import { mathDisplay } from './config/math.ts'
import type { ExactDisplay, Step, Value } from './mathObjects.ts'

export const dotProduct = (left: Fraction[], right: Fraction[]) =>
  sum(left.map((value, i) => value.mul(right[i])))
export const scalarValue = (value: Fraction, exact?: ExactDisplay): Value => ({
  kind: 'scalar',
  cells: [[value]],
  exact,
})

export function vectorMeasurement(
  op: 'magnitude' | 'normalize' | 'distance' | 'angle' | 'cross',
  a: Value,
  b: Value | undefined,
  steps: Step[],
): Value {
  const left = a.cells.map((row) => row[0])
  const right = b?.cells.map((row) => row[0]) ?? []
  if (b && left.length !== right.length)
    throw Error('Both vectors must have the same number of components.')

  if (op === 'cross') {
    if (left.length !== 3) throw Error('The cross product requires two 3D vectors.')
    const cells = left.map((_, i) => {
      const j = (i + 1) % 3,
        k = (i + 2) % 3
      const entry = left[j].mul(right[k]).sub(left[k].mul(right[j]))
      steps.push({
        text: 'Compute the ' + 'xyz'[i] + ' component using the other two axes.',
        formula: `(${left[j]} × ${right[k]}) − (${left[k]} × ${right[j]}) = ${entry}`,
        arrows: [
          {
            label: 'Normal ' + 'xyz'[i] + ' component',
            end: left.map((_, axis) => (axis === i ? entry : new Fraction(0n))),
          },
        ],
      })
      return [entry]
    })
    return { kind: 'vector', cells }
  }

  const measured = op === 'distance' ? left.map((value, i) => value.sub(right[i])) : left
  if (op === 'distance')
    steps.push({
      text: 'Find the displacement between the two endpoints.',
      cells: measured.map((value) => [value]),
      arrows: [{ label: 'Displacement', start: right, end: left }],
    })
  const squared = dotProduct(measured, measured)
  if (op === 'magnitude' || op === 'normalize') {
    measured.forEach((value, axis) => {
      steps.push({
        phase: 'Square the components',
        text: 'Find the squared contribution from the ' + 'xyz'[axis] + ' component.',
        formula: '(' + value + ')² = ' + value.mul(value),
        active: [axis],
        arrows: [
          {
            label: 'Component ' + 'xyz'[axis],
            end: measured.map((entry, index) => (index === axis ? entry : new Fraction(0n))),
          },
        ],
      })
    })
  }
  steps.push({
    text: 'Square the components, then add the squares.',
    formula: measured.map((value) => '(' + value + ')²').join(' + ') + ' = ' + squared,
  })
  const length = rationalRoot(squared)
  if (op === 'normalize') {
    if (squared.n === 0n) throw Error('The zero vector has no direction to normalize.')
    steps.push({
      text: 'Divide every component by the length.',
      formula: '‖v‖ = ' + (length ?? '√(' + squared + ')'),
    })
    return length
      ? { kind: 'vector', cells: left.map((value) => [value.div(length)]) }
      : { kind: 'vector', cells: a.cells, exact: { type: 'root-denominator', radicand: squared } }
  }
  if (op === 'angle') {
    const productOfSquares = squared.mul(dotProduct(right, right))
    if (productOfSquares.n === 0n) throw Error('The angle is undefined for a zero vector.')
    const product = dotProduct(left, right)
    const denominator = rationalRoot(productOfSquares)
    const cosine = denominator
      ? product.div(denominator).toString()
      : product + ' / √(' + productOfSquares + ')'
    const radians = Math.acos(
      Math.max(-1, Math.min(1, product.toNumber() / Math.sqrt(productOfSquares.toNumber()))),
    )
    const approximation = Number.isFinite(radians)
      ? ((radians * 180) / Math.PI).toFixed(mathDisplay.angleDecimalPlaces) + '°'
      : undefined
    steps.push({
      text: 'Divide the dot product by the product of the lengths.',
      formula: 'cos θ = ' + cosine,
    })
    return scalarValue(product, {
      type: 'expression',
      text: 'arccos(' + cosine + ')',
      approximation,
    })
  }
  return length ? scalarValue(length) : scalarValue(squared, { type: 'root', radicand: squared })
}
