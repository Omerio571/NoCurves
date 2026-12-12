import { mathDisplay } from './config/math.ts'
import { formulas } from './formulas.ts'
import type { Equation, Step, Value } from './mathObjects.ts'
import { operations } from './operationDefinitions.ts'
import { operationRule } from './operationRules.ts'
import { scalarApproximation, scalarNotation } from './scalarExpressions.ts'
import { constructionSteps } from './vectorConstruction.ts'
import type { ConstructionMethod } from './vectorConstruction.ts'

type CalculationScope = 'equation' | 'dependencies' | 'all'
export type Calculation = { steps: Step[]; value: Value }

export function prepareCalculation(
  equations: Equation[],
  evaluation: { calculations: Map<string, Calculation>; dependencies: Map<string, Set<string>> },
  selected: string,
  method: ConstructionMethod,
  scope: CalculationScope,
) {
  const selectedEquation = equations.find((item) => item.name === selected) ?? equations.at(-1)
  const stepsByEquation = new Map(
    equations.map((item) => {
      const calculation = evaluation.calculations.get(item.name)
      return [item.name, calculation ? equationSteps(item, calculation, method) : []]
    }),
  )
  const related = equationSequence(
    equations,
    evaluation.dependencies,
    selectedEquation,
    'dependencies',
  )
  const sequence =
    scope === 'dependencies'
      ? related
      : equationSequence(equations, evaluation.dependencies, selectedEquation, scope)
  const timeline = sequence
    .filter(({ hidden }) => !hidden)
    .flatMap((equation) =>
      (stepsByEquation.get(equation.name) ?? []).map((step, localIndex) => ({
        equation,
        step,
        localIndex,
      })),
    )
  return { selectedEquation, stepsByEquation, related, timeline }
}

export function equationSequence(
  equations: Equation[],
  dependencies: Map<string, Set<string>>,
  selected: Equation | undefined,
  scope: CalculationScope,
) {
  if (scope === 'equation') return selected ? [selected] : []
  const byName = new Map(equations.map((item) => [item.name, item]))
  const visited = new Set<string>()
  const sequence: Equation[] = []
  function visit(name: string) {
    if (visited.has(name)) return
    visited.add(name)
    for (const dependency of dependencies.get(name) ?? []) visit(dependency)
    const item = byName.get(name)
    if (item) sequence.push(item)
  }
  if (scope === 'all') equations.forEach((item) => visit(item.name))
  else if (selected) visit(selected.name)
  return sequence
}

function valueNotation(value: Value) {
  if (value.kind === 'scalar') return scalarNotation(value)
  const entries =
    value.kind === 'vector'
      ? '(' + value.cells.map(([entry]) => entry).join(', ') + ')'
      : '[' + value.cells.map((row) => row.join(', ')).join('; ') + ']'
  return value.exact?.type === 'root-denominator'
    ? entries + ' / √(' + value.exact.radicand + ')'
    : entries
}

function operationNotation(equation: Equation, names: string[]) {
  const [a, b, c] = names
  const op = equation.op
  if (op === 'expression') return equation.a
  if (op === 'weightedDot') return a + 'ᵀ · ' + c + ' · ' + b
  if (op === 'squareRoot') return '√(' + a + ')'
  if (op === 'magnitude') return '‖' + a + '‖'
  if (op === 'normalize') return a + ' / ‖' + a + '‖'
  if (op === 'distance') return '‖' + a + ' − ' + b + '‖'
  if (op === 'angle') return '∠(' + a + ', ' + b + ')'
  if (op === 'determinant') return 'det(' + a + ')'
  if (op === 'transpose') return '(' + a + ')ᵀ'
  if (op === 'inverse') return '(' + a + ')⁻¹'
  if (op === 'ref' || op === 'rref') return op.toUpperCase() + '(' + a + ')'
  if (op === 'gramSchmidt') return 'Gram–Schmidt(' + a + ')'
  if (op === 'project') return 'proj(' + a + ' onto ' + b + ')'
  if (op === 'changeBasis') return '(' + a + ')⁻¹' + ' · ' + b
  if (op === 'characteristic') return 'det(λI − ' + a + ')'
  const operation = operations.find((item) => item.id === op)!
  if (
    [
      'add',
      'subtract',
      'scale',
      'dot',
      'multiply',
      'divide',
      'power',
      'hadamard',
      'cross',
    ].includes(op)
  )
    return a + ' ' + operation.symbol + ' ' + b
  return operation.label + '(' + names.join(', ') + ')'
}

export function equationNotation(equation: Equation, operands?: string[]) {
  if (equation.op === 'expression' && equation.a.includes('=')) return equation.a
  const operation = operations.find((item) => item.id === equation.op)!
  const names = [equation.a, equation.b, equation.c ?? ''].slice(0, operation.inputs.length)
  return equation.name + ' = ' + operationNotation(equation, operands ?? names)
}

export function substitutedNotation(equation: Equation, operands: Value[]) {
  if (!operands.length || equation.op === 'expression') return undefined
  return equation.name + ' = ' + operationNotation(equation, operands.map(valueNotation))
}

export function operationValuesNotation(op: Equation['op'], operands: Value[]) {
  return operationNotation({ op, name: '', a: '', b: '' }, operands.map(valueNotation))
}

export function equationSteps(
  equation: Equation,
  calculation: Calculation,
  method: ConstructionMethod,
): Step[] {
  const steps = constructionSteps(equation, calculation, method)
  const operands =
    equation.op === 'expression'
      ? undefined
      : calculation.steps.find((step) => step.operands)?.operands
  const template = formulas.find((item) => item.id === equation.formulaId)
  const generalRule = template?.notation ?? operationRule(equation.op, operands ?? [])
  const namedRule = equationNotation(equation) + '\n' + generalRule
  const formula: Step = {
    stage: 'inputs',
    inputPresentation: 'general',
    text:
      equation.op === 'ref' || equation.op === 'rref'
        ? 'Use row operations to put the matrix into echelon form.'
        : equation.op === 'gramSchmidt'
          ? 'Turn the columns into perpendicular directions without changing their span.'
          : 'Start with the original formula.',
    formula: equationNotation(equation) + (template ? ' · ' + template.notation : ''),
    rule: namedRule,
    operands,
  }
  const substitution: Step[] = operands?.length
    ? [
        {
          stage: 'inputs',
          inputPresentation: 'substituted',
          text: 'Replace each input with its current value.',
          formula: substitutedNotation(equation, operands),
          rule: namedRule,
          operands,
        },
      ]
    : []
  return [
    formula,
    ...substitution,
    ...steps.map((step) => ({ ...step, rule: step.rule ?? generalRule })),
  ]
}

export function decimalResult(value: Value) {
  if (value.kind !== 'scalar' || value.exact?.type === 'expression') return undefined
  if (!value.exact && value.cells[0][0].d === 1n) return undefined
  const approximation = scalarApproximation(value)
  if (approximation === undefined || !Number.isFinite(approximation)) return undefined
  const rounded = Number(approximation.toFixed(mathDisplay.calculationDecimalPlaces))
  return !rounded && approximation !== 0 ? approximation.toExponential(2) : rounded.toString()
}
