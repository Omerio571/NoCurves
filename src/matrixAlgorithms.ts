import { Fraction, sum } from './arithmetic.ts'
import type { Step } from './mathObjects.ts'

export function reduceRows(source: Fraction[][], pivotColumns: number, reduced = true) {
  const cells = source.map((row) => [...row])
  const steps: Step[] = []
  let pivot = 0
  const record = (text: string, active: number[], rule: string, substitution?: string) =>
    steps.push({ text, active, rule, substitution, cells: cells.map((row) => [...row]) })
  const rowLabel = (row: number) => 'R' + (row + 1)
  const entries = (row: Fraction[]) => '(' + row.join(', ') + ')'
  for (let column = 0; column < pivotColumns && pivot < cells.length; column++) {
    const index = cells.findIndex((row, i) => i >= pivot && row[column].n !== 0n)
    if (index < 0) continue
    if (index !== pivot) {
      ;[cells[pivot], cells[index]] = [cells[index], cells[pivot]]
      record(
        'Swap in a row with a nonzero entry in the pivot column.',
        [pivot, index],
        rowLabel(pivot) + ' ↔ ' + rowLabel(index),
        entries(cells[index]) + ' ↔ ' + entries(cells[pivot]),
      )
    }
    const divisor = cells[pivot][column]
    if (divisor.n !== divisor.d) {
      const before = cells[pivot]
      cells[pivot] = cells[pivot].map((value) => value.div(divisor))
      const row = rowLabel(pivot)
      record(
        'Divide row ' + (pivot + 1) + ' by its pivot to make the pivot 1.',
        [pivot],
        row + ' ← ' + row + ' ÷ pivot',
        entries(before) + ' ÷ (' + divisor + ') = ' + entries(cells[pivot]),
      )
    }
    cells.forEach((row, i) => {
      const factor = row[column]
      if (i === pivot || (!reduced && i < pivot) || factor.n === 0n) return
      cells[i] = row.map((value, j) => value.sub(factor.mul(cells[pivot][j])))
      record(
        'Use row ' +
          (pivot + 1) +
          ' to make the entry in row ' +
          (i + 1) +
          ', column ' +
          (column + 1) +
          ' zero.',
        [i],
        rowLabel(i) + ' ← ' + rowLabel(i) + ' − factor × ' + rowLabel(pivot),
        'factor = ' +
          row[column] +
          ' ÷ (' +
          cells[pivot][column] +
          ') = ' +
          factor +
          '\n' +
          entries(row) +
          ' − (' +
          factor +
          ') × ' +
          entries(cells[pivot]) +
          ' = ' +
          entries(cells[i]),
      )
    })
    pivot++
  }
  return { cells, steps, rank: pivot }
}
export function determinant(cells: Fraction[][]): Fraction {
  if (cells.length !== cells[0].length) throw Error('A determinant requires a square matrix.')
  if (cells.length === 1) return cells[0][0]
  return sum(
    cells[0].map((value, column) => {
      const minor = determinant(cells.slice(1).map((row) => row.filter((_, j) => j !== column)))
      return (column % 2 ? value.neg() : value).mul(minor)
    }),
  )
}
