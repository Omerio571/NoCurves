import { calculate } from './operations.ts'
import { operations } from './operationDefinitions.ts'
import { evaluateExpression } from './workspaceExpression.ts'
import type { Equation, Operation, Value } from './mathObjects.ts'
import type { Workspace } from './storage.ts'

export function copyWorkspaceObject(workspace: Workspace, sourceId: string, id: string) {
  const source = workspace.objects.find((object) => object.id === sourceId)
  if (!source) return workspace.objects
  const names = new Set([...workspace.objects, ...workspace.equations].map(({ name }) => name))
  const base = source.name || source.kind
  const first = base[0]
  const alphabet = /[A-Z]/.test(first) ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'abcdefghijklmnopqrstuvwxyz'
  const start = alphabet.indexOf(first) + 1
  const candidates = alphabet.slice(start) + alphabet.slice(0, start)
  const nextLetter = [...candidates].find((letter) => !names.has(letter))
  let suffix = 2
  if (!nextLetter) {
    while (names.has(base + suffix)) suffix++
  }
  const copy = {
    ...source,
    id,
    name: nextLetter ?? base + suffix,
    cells: source.cells.map((row) => [...row]),
  }
  return workspace.objects.flatMap((object) => (object.id === sourceId ? [object, copy] : [object]))
}

export function equationOperationChoices(
  equation: Equation,
  values: Map<string, Value>,
  objectNames: string[] = [],
) {
  function read(source: string | undefined): Value | undefined {
    if (!source?.trim()) return undefined
    try {
      return evaluateExpression(source, (name) => {
        const value = name !== equation.name ? values.get(name) : undefined
        if (!value) throw Error('Unresolved operand')
        return value
      }).value
    } catch {
      return undefined
    }
  }
  const sources = [equation.a, equation.b, equation.c]
  const current = sources.map(read)
  const compatible = (op: Operation, operands: (Value | undefined)[]) => {
    const definition = operations.find((item) => item.id === op)!
    if (
      !definition.inputs.every(
        (kinds, index) => operands[index] && kinds.includes(operands[index]!.kind),
      )
    )
      return false
    try {
      calculate(
        op,
        operands[0]!,
        definition.inputs[1] ? operands[1] : undefined,
        definition.inputs[2] ? operands[2] : undefined,
      )
      return true
    } catch {
      return false
    }
  }

  return operations.flatMap(({ id, label, inputs }) => {
    if (id === equation.op) return [{ label, equation }]
    if (id === 'expression') return []
    if (compatible(id, current)) {
      return [
        {
          label,
          equation: {
            ...equation,
            op: id,
            formulaId: undefined,
            c: inputs.length > 2 ? equation.c : undefined,
          },
        },
      ]
    }

    // Scaling a vector by 1 keeps that vector unchanged until the student edits the factor.
    if (
      (id === 'scale' || id === 'multiply') &&
      current[0]?.kind === 'vector' &&
      current[1]?.kind === 'vector'
    ) {
      const factor = read('1')!
      if (compatible(id, [factor, current[0]]))
        return [
          {
            label: label + ' with a scalar',
            equation: {
              ...equation,
              op: id,
              a: '1',
              b: equation.a,
              c: undefined,
              formulaId: undefined,
            },
          },
        ]
    }
    const vector = current[0]?.kind === 'vector' ? 0 : current[1]?.kind === 'vector' ? 1 : -1
    if (vector >= 0 && inputs.length === 2 && inputs.every((kinds) => kinds.includes('vector'))) {
      const a = sources[vector]!
      const b = objectNames.find(
        (name) =>
          name !== a &&
          values.get(name)?.kind === 'vector' &&
          compatible(id, [current[vector], values.get(name)]),
      )
      if (b)
        return [
          {
            label: label + ' with ' + b,
            equation: { ...equation, op: id, a, b, c: undefined, formulaId: undefined },
          },
        ]
    }
    return []
  })
}

export function reorderItems<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const reordered = [...items]
  const [item] = reordered.splice(from, 1)
  reordered.splice(to, 0, item)
  return reordered
}
