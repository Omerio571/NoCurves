import { mathDisplay } from './config/math.ts'

export const validName = /^[a-zA-Z][a-zA-Z0-9_]*$/
export function renameReference(source: string, previous: string, next: string) {
  if (previous === next || !validName.test(previous) || !validName.test(next)) return source
  const boundary = previous === 'sqrt' ? '\\b(?!\\s*\\()' : '\\b'
  return source.replace(new RegExp('\\b' + previous + boundary, 'g'), next)
}
const numeric = /^(?:\d+(?:\.\d*)?|\.\d+)$/
export type Operator = '+' | '-' | '*' | '/' | '^'

type ExpressionActions<T> = {
  number: (raw: string) => T
  name: (name: string) => T
  negative: (value: T) => T
  binary: (operator: Operator, left: T, right: T) => T
  root: (value: T) => T
  literal?: (kind: 'vector' | 'matrix', rows: T[][]) => T
}

export function parseExpression<T>(source: string, actions: ExpressionActions<T>): T {
  const input = source
    .replaceAll('−', '-')
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
    .trim()
  if (input.length > mathDisplay.maxCellLength) throw Error('Use a shorter expression.')
  const tokens = input.match(/\d*\.\d+|\d+\.?|[a-zA-Z][a-zA-Z0-9_]*|[^\s]/g) ?? []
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
    const left = atom()
    if (peek() !== '^') return left
    index++
    return actions.binary('^', left, unary())
  }
  function product(): T {
    let value = unary()
    while (peek() === '*' || peek() === '/') {
      const operator = tokens[index++] as '*' | '/'
      value = actions.binary(operator, value, unary())
    }
    return value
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
