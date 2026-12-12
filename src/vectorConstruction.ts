import type { Equation, Step, Value } from './mathObjects.ts'

export const constructionMethods = [
  ['components', 'Component by component'],
  ['triangle', 'Tip to tail'],
  ['parallelogram', 'Parallelogram'],
] as const
export type ConstructionMethod = (typeof constructionMethods)[number][0]
export type VectorVisual = {
  kind: 'decompose' | 'component' | 'assemble' | 'translate' | 'parallelogram'
  axis?: number
}

const tuple = (value: Value) => '(' + value.cells.map((row) => row[0]).join(', ') + ')'
const axisTerms = (value: Value) =>
  value.cells
    .map(
      ([entry], i) =>
        '(' + value.cells.map((_, j) => (i === j ? entry.toString() : '0')).join(', ') + ')',
    )
    .join(' + ')

export function constructionSteps(
  equation: Equation,
  calculation: { steps: Step[]; value: Value },
  method: ConstructionMethod,
): Step[] {
  const [a, b] = calculation.steps[0]?.operands ?? []
  if (
    (equation.op !== 'add' && equation.op !== 'subtract') ||
    a?.kind !== 'vector' ||
    b?.kind !== 'vector' ||
    a.cells.length > 3 ||
    a.exact ||
    b.exact
  )
    return calculation.steps
  const subtract = equation.op === 'subtract'
  const [first, ...entries] = calculation.steps
  const last = entries.at(-1)!
  const inputs: Step = {
    ...first,
    text: 'Draw both original vectors from the origin.',
    formula: tuple(a) + ' and ' + tuple(b),
  }
  if (method === 'components') {
    return [
      inputs,
      {
        ...first,
        visual: { kind: 'decompose' },
        text: 'Break each vector into axis-aligned moves. These moves take you to the same endpoint.',
        formula: equation.a + ' = ' + axisTerms(a) + ' · ' + equation.b + ' = ' + axisTerms(b),
      },
      ...entries
        .filter((step) => step.active && step.stage !== 'result')
        .map((step) => ({
          ...step,
          visual: { kind: 'component', axis: step.active![0] } as const,
          text: (subtract ? 'Subtract' : 'Add') + ' along the ' + 'xyz'[step.active![0]] + ' axis.',
        })),
      {
        ...last,
        visual: { kind: 'assemble' },
        text: 'Follow the resulting component moves to build the final vector.',
        formula: axisTerms(calculation.value) + ' = ' + tuple(calculation.value),
      },
    ]
  }
  const parallelogram = method === 'parallelogram'
  return [
    inputs,
    {
      ...first,
      stage: 'translate',
      visual: { kind: parallelogram ? 'parallelogram' : 'translate' },
      text: parallelogram
        ? subtract
          ? 'Reverse the second vector. Draw parallel copies of the first arrow and the reversed arrow.'
          : 'Draw a parallel copy of each vector starting at the other vector’s tip.'
        : subtract
          ? 'Reverse the second vector and place its tail at the tip of the first.'
          : 'Move the tail of the second arrow to the tip of the first.',
    },
    {
      ...last,
      visual: { kind: parallelogram ? 'parallelogram' : 'translate' },
      text: parallelogram
        ? 'The diagonal from the origin ends at the opposite corner.'
        : 'Draw the resultant from the origin to the final arrow tip.',
      formula: tuple(calculation.value),
    },
  ]
}
