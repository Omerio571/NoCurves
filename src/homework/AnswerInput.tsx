import { Matrix } from '../WorkspacePanel.tsx'
import type { AnswerFormat, AnswerGrid } from './model.ts'

export function AnswerInput({
  format,
  cells,
  onChange,
  resize,
  label = 'Answer',
}: {
  format: AnswerFormat
  cells: AnswerGrid
  onChange: (cells: AnswerGrid) => void
  resize?: boolean
  label?: string
}) {
  const set = format === 'Unordered set'
  const scalar = format === 'Number or expression'
  const vector = format === 'Vector' || format === 'Eigenvector'
  const rows = cells.length,
    columns = cells[0].length
  function shape(r: number, c: number) {
    onChange(
      Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => cells[i]?.[j] ?? '')),
    )
  }
  const fields = cells.flatMap((row, i) =>
    row.map((value, j) => (
      <input
        key={i + ',' + j}
        aria-label={
          scalar
            ? label
            : set
              ? label + ' value ' + (j + 1)
              : vector
                ? label + ' component ' + (i + 1)
                : label + ' row ' + (i + 1) + ' column ' + (j + 1)
        }
        size={Math.max(4, Math.min(22, value.length + 1))}
        value={value}
        spellCheck={false}
        onChange={(event) =>
          onChange(
            cells.map((line, r) =>
              line.map((cell, c) => (r === i && c === j ? event.target.value : cell)),
            ),
          )
        }
      />
    )),
  )
  return (
    <div className="answer-input">
      {resize && !scalar && !set && (
        <div className="answer-dimensions">
          <label>
            {vector ? 'Components' : 'Rows'}{' '}
            <select value={rows} onChange={(event) => shape(Number(event.target.value), columns)}>
              {[1, 2, 3].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {!vector && (
            <label>
              Columns{' '}
              <select value={columns} onChange={(event) => shape(rows, Number(event.target.value))}>
                {[1, 2, 3].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {scalar ? (
        fields
      ) : set ? (
        <div className="set-fields">
          <span>{'{'}</span>
          {fields}
          <span>{'}'}</span>
        </div>
      ) : (
        <Matrix columns={columns} className="answer-matrix">
          {fields}
        </Matrix>
      )}
      {set && (
        <div className="answer-dimensions">
          {columns < 30 && (
            <button type="button" className="secondary" onClick={() => shape(1, columns + 1)}>
              + Value
            </button>
          )}
          {columns > 1 && (
            <button type="button" className="secondary" onClick={() => shape(1, columns - 1)}>
              Remove last value
            </button>
          )}
        </div>
      )}
      {format === 'Basis' && <small>Enter one basis vector per column.</small>}
    </div>
  )
}
