import { parseCell, validName, zero } from './arithmetic.ts'
import type { ObjectEntry, Equation, Value } from './mathObjects.ts'
import { operations } from './operationDefinitions.ts'
import { calculate } from './operations.ts'
import { formulas } from './formulas.ts'
import type { Kind } from './mathObjects.ts'
import {
  ensureOperand,
  evaluateExpression,
  evaluateWorkspaceEquation,
} from './workspaceExpression.ts'

export function evaluate(objects: ObjectEntry[], equations: Equation[]) {
  const values = new Map<string, Value>()
  const errors = new Map<string, string>()
  const calculations = new Map<string, ReturnType<typeof calculate>>()
  const dependencies = new Map<string, Set<string>>()
  const names = [...objects, ...equations].map((item) => item.name)
  const resolving = new Set<string>()
  const stack: string[] = []
  function checkName(name: string) {
    if (!validName.test(name)) throw Error('Use a name beginning with a letter.')
    if (names.filter((candidate) => candidate === name).length > 1)
      throw Error('Choose a unique name for this object.')
  }
  function read(name: string): Value {
    checkName(name)
    const parent = stack.at(-1)
    if (parent) {
      const references = dependencies.get(parent) ?? new Set<string>()
      references.add(name)
      dependencies.set(parent, references)
    }
    const previous = values.get(name)
    if (previous) return previous
    if (resolving.has(name)) throw Error('These definitions refer to each other in a circle.')
    const object = objects.find((item) => item.name === name)
    const equation = equations.find((item) => item.name === name)
    resolving.add(name)
    stack.push(name)
    try {
      if (object) {
        if (object.preset === 'variable' && !object.cells[0][0].trim()) {
          const value: Value = {
            kind: 'scalar',
            cells: [[zero]],
            exact: { type: 'expression', text: name },
          }
          values.set(name, value)
          return value
        }
        const value: Value =
          object.kind === 'scalar'
            ? ensureOperand(
                evaluateExpression(object.cells[0][0], read).value,
                ['scalar'],
                'scalar cell',
              )
            : {
                kind: object.kind,
                cells: object.cells.map((row) => row.map((cell) => parseCell(cell, readScalar))),
              }
        values.set(name, value)
        return value
      }
      if (equation) {
        const inputs =
          formulas.find((item) => item.id === equation.formulaId)?.inputs ??
          operations.find((item) => item.id === equation.op)!.inputs
        const result =
          equation.op === 'expression'
            ? evaluateWorkspaceEquation(equation.a, read)
            : (() => {
                const operands = inputs.map((kinds, index) =>
                  readOperand([equation.a, equation.b, equation.c ?? ''][index], kinds, index),
                )
                const calculation = calculate(equation.op, operands[0], operands[1], operands[2])
                return {
                  ...calculation,
                  steps: calculation.steps.map((step) => ({ ...step, operands })),
                }
              })()
        if (equation.op === 'expression' && !result.steps.length) {
          result.steps.push({
            text: 'Read the value of the expression.',
            cells: result.value.cells,
            exact: result.value.exact,
            stage: 'result',
          })
        }
        calculations.set(name, result)
        values.set(name, result.value)
        return result.value
      }
      throw Error('Define ' + name + ' first.')
    } finally {
      stack.pop()
      resolving.delete(name)
    }
  }
  function readScalar(name: string) {
    if (!names.includes(name)) throw Error('Define the scalar ' + name + ' first.')
    const value = read(name)
    if (value.kind !== 'scalar') throw Error(name + ' must be a scalar to use it in a cell.')
    if (value.exact)
      throw Error(
        name + ' is an exact radical or angle. Cell expressions currently use rational inputs.',
      )
    return value.cells[0][0]
  }
  function readOperand(source: string, kinds: Kind[], index: number): Value {
    const name = source.trim()
    const position = ['first', 'second', 'third'][index]
    if (!name) throw Error('Choose an available ' + position + ' object.')
    if (validName.test(name) && !names.includes(name))
      throw Error('Choose an available ' + position + ' object or define ' + name + ' first.')
    return ensureOperand(evaluateExpression(name, read).value, kinds, position)
  }
  objects.forEach((item) => {
    try {
      read(item.name)
    } catch (error) {
      errors.set(item.id, (error as Error).message)
    }
  })
  equations.forEach((item) => {
    try {
      read(item.name)
    } catch (error) {
      errors.set(item.name, (error as Error).message)
    }
  })
  return { values, errors, calculations, dependencies }
}
