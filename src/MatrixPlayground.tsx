import { useMemo, useState } from 'react'
import { Graph } from './Graph.tsx'
import type { GraphSettings } from './Graph.tsx'
import { Matrix, ReadValue } from './WorkspacePanel.tsx'
import { defaultDragPrecision } from './config/dragPrecision.ts'
import type { DragPrecision } from './config/dragPrecision.ts'
import { graphStyle } from './config/graph.ts'
import { applyDraggedCoordinates } from './coordinateSnap.ts'
import {
  matrixPresets,
  playgroundMatrix,
  playgroundScene,
  playgroundVector,
} from './matrixPlayground.ts'
import type { MatrixPreset } from './matrixPlayground.ts'

export function MatrixPlayground() {
  const [preset, setPreset] = useState<MatrixPreset | ''>('Shear')
  const [matrix, setMatrix] = useState(() => playgroundMatrix('Shear'))
  const [vector, setVector] = useState(playgroundVector)
  const [settings, setSettings] = useState<GraphSettings>()
  const [precision, setPrecision] = useState<DragPrecision>(defaultDragPrecision)
  const { image, signedArea, plots, grid, errors } = useMemo(
    () => playgroundScene(matrix, vector),
    [matrix, vector],
  )
  const matrixError = errors.get(matrix.id)
  const vectorError = errors.get(vector.id)
  const orientation =
    signedArea &&
    (signedArea.n === 0n
      ? 'The plane collapses to a line or a point.'
      : signedArea.n < 0n
        ? 'Orientation reverses.'
        : 'Orientation is preserved.')

  function usePreset(next: MatrixPreset) {
    setPreset(next)
    setMatrix(playgroundMatrix(next))
  }

  return (
    <div className="visual-demonstration-layout matrix-playground">
      <section className="panel workspace-body" aria-label="Playground inputs">
        <h2>Matrix and vector</h2>
        <label className="playground-preset">
          Preset
          <select
            value={preset}
            onChange={(event) => {
              if (event.target.value) usePreset(event.target.value as MatrixPreset)
            }}
          >
            <option value="" disabled>
              Custom
            </option>
            {Object.keys(matrixPresets).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <div className="object-expression">
          A =
          <Matrix columns={2}>
            {matrix.cells.flatMap((row, i) =>
              row.map((cell, j) => (
                <input
                  key={i + '-' + j}
                  aria-label={'A row ' + (i + 1) + ' column ' + (j + 1)}
                  value={cell}
                  style={{ color: graphStyle.objectColors[j] }}
                  onChange={(event) => {
                    const cell = event.target.value
                    setPreset('')
                    setMatrix((item) => ({
                      ...item,
                      cells: item.cells.map((row, r) =>
                        r === i ? row.map((old, c) => (c === j ? cell : old)) : row,
                      ),
                    }))
                  }}
                />
              )),
            )}
          </Matrix>
        </div>
        {matrixError && (
          <p className="error" role="status">
            {matrixError}
          </p>
        )}
        <div className="object-expression">
          v =
          <Matrix columns={1}>
            {vector.cells.map(([cell], i) => (
              <input
                key={i}
                aria-label={i === 0 ? 'v x-coordinate' : 'v y-coordinate'}
                value={cell}
                onChange={(event) => {
                  const cell = event.target.value
                  setVector((item) => ({
                    ...item,
                    cells: item.cells.map((row, axis) => (axis === i ? [cell] : row)),
                  }))
                }}
              />
            ))}
          </Matrix>
        </div>
        {vectorError && (
          <p className="error" role="status">
            {vectorError}
          </p>
        )}
        <button
          className="secondary"
          onClick={() => {
            usePreset('Shear')
            setVector(playgroundVector())
          }}
        >
          Reset values
        </button>
      </section>
      <section className="panel" aria-label="Matrix transformation">
        <div className="visual-step-explanation">
          <h2>Drag v and watch Av</h2>
          <div className="playground-results">
            {image && (
              <span className="formula">
                Av = <ReadValue cells={image.cells} />
              </span>
            )}
            {signedArea && <span className="formula">det(A) = {String(signedArea)}</span>}
          </div>
          {orientation && <p>{orientation}</p>}
        </div>
        <Graph
          plots={plots}
          automatic={2}
          gridTransform={grid}
          area={false}
          compareGrids
          showReferences
          paused={false}
          speed={1}
          settings={settings}
          onSettings={setSettings}
          dragPrecision={{ value: precision, set: setPrecision }}
          onMove={(id, changes) => {
            if (id === vector.id) setVector((item) => applyDraggedCoordinates(item, changes))
          }}
        />
      </section>
    </div>
  )
}
