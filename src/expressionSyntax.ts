import { mathDisplay } from './config/math.ts'

export const validName = /^[a-zA-Zα-ωΑ-Ω][a-zA-Zα-ωΑ-Ω0-9_]*$/
export function renameReference(source: string, previous: string, next: string) {
  if (previous === next || !validName.test(previous) || !validName.test(next)) return source
  const nameCharacters = '[a-zA-Zα-ωΑ-Ω0-9_]'
  const call = previous === 'sqrt' ? '(?!\\s*\\()' : ''
  return source.replace(
    new RegExp('(?<!' + nameCharacters + ')' + previous + '(?!' + nameCharacters + ')' + call, 'g'),
    next,
  )
}
const numeric = /^(?:\d+(?:\.\d*)?|\.\d+)$/
type Operator = '+' | '-' | '*' | '/' | '^'

type ExpressionActions<T> = {
  number: (raw: string) => T
  name: (name: string) => T
  negative: (value: T) => T
  binary: (operator: Operator, left: T, right: T) => T
  root: (value: T) => T
  literal?: (kind: 'vector' | 'matrix', rows: T[][]) => T
  call?: (name: string, args: T[]) => T
  functions?: ReadonlySet<string>
  transpose?: (value: T) => T
  implicitProduct?: boolean
}

export function parseExpression<T>(source: string, actions: ExpressionActions<T>): T {
  const input = source
    .replaceAll('−', '-')
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
    .replaceAll('⁻¹', '^(-1)')
    .trim()
  if (input.length > mathDisplay.maxCellLength) throw Error('Use a shorter expression.')
  const tokens = input.match(/\d*\.\d+|\d+\.?|[a-zA-Zα-ωΑ-Ω][a-zA-Zα-ωΑ-Ω0-9_]*|[^\s]/g) ?? []
  let index = 0
  const peek = () => tokens[index]
  function requireToken(token: string) {
    if (tokens[index++] !== token) throw Error('Close the expression with ' + token + '.')
  }
  function row() {
    const entries = [expression()]
    while (peek() === ',') {
      index++
      entries.push(expression())
    }
    return entries
  }
  function group(token: string): T {
    const entries = row()
    if (token === '(') {
      requireToken(')')
      if (entries.length === 1) return entries[0]
      if (!actions.literal) throw Error('Use one scalar in this field.')
      return actions.literal(
        'vector',
        entries.map((entry) => [entry]),
      )
    }
    if (!actions.literal) throw Error('Use one scalar in this field.')
    const rows = [entries]
    while (peek() === ';') {
      index++
      rows.push(row())
    }
    requireToken(']')
    return actions.literal('matrix', rows)
  }
  function atom(): T {
    const token = tokens[index++]
    if (token === '(' || token === '[') return group(token)
    if (token === '√' || (token === 'sqrt' && peek() === '(')) return actions.root(atom())
    if ((token === '|' || token === '‖') && actions.call) {
      const value = expression()
      requireToken(token)
      return actions.call(token === '|' ? 'abs' : 'norm', [value])
    }
    if (actions.call && actions.functions?.has(token) && peek() === '(') {
      index++
      const args = row()
      requireToken(')')
      return actions.call(token, args)
    }
    if (token && numeric.test(token)) return actions.number(token)
    if (token && validName.test(token)) return actions.name(token)
    throw Error('Enter a number, expression, or defined name.')
  }
  function unary(): T {
    if (peek() === '+' || peek() === '-') {
      const sign = tokens[index++]
      const value = unary()
      return sign === '-' ? actions.negative(value) : value
    }
    let left = atom()
    while (actions.transpose && peek() === 'ᵀ') {
      index++
      left = actions.transpose(left)
    }
    if (peek() !== '^') return left
    index++
    return actions.binary('^', left, unary())
  }
  function product(): T {
    let value = unary()
    for (;;) {
      const token = peek()
      if (token === '*' || token === '/') {
        index++
        value = actions.binary(token, value, unary())
      } else if (
        actions.implicitProduct &&
        token &&
        (validName.test(token) || token === '√' || token === '(' || token === '[')
      ) {
        value = actions.binary('*', value, unary())
      } else {
        return value
      }
    }
  }
  function expression(): T {
    let value = product()
    while (peek() === '+' || peek() === '-') {
      const operator = tokens[index++] as '+' | '-'
      value = actions.binary(operator, value, product())
    }
    return value
  }
  const value = expression()
  if (index < tokens.length)
    throw Error('Check the expression. Use × between factors and match brackets and parentheses.')
  return value
}
