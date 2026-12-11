import { useState } from 'react'
import { CalculationPanel } from './CalculationPanel.tsx'
import { Graph } from './Graph.tsx'
import type { GraphSettings } from './Graph.tsx'
import { cameraSettings, graphStyle } from './config/graph.ts'
import { dialogueStepDuration } from './config/animation.ts'
import { usePlayback } from './usePlayback.ts'
import {
  demonstrationPlots,
  hasTransformedGrid,
  visualDemonstrations,
} from './visualDemonstrations.ts'
import type { DemonstrationFrame } from './visualDemonstrations.ts'
import { MatrixPlayground } from './MatrixPlayground.tsx'

function StepExplanation({ frame }: { frame: DemonstrationFrame }) {
  const { matrix } = frame
  return (
    <div className="visual-step-explanation" aria-live="polite">
      <h2>{frame.title}</h2>
      <p>{frame.text}</p>
      {frame.formula && <div className="formula">{frame.formula}</div>}
      {matrix && frame.showBasisVectors !== false && (
        <div className="visual-basis" aria-label="Basis vectors shown on the graph">
          {matrix.cells[0].map((_, column) => (
            <span
              key={column}
              data-focused={frame.focusColumn === column || undefined}
              style={{ color: graphStyle.objectColors[column] }}
            >
              {frame.basisLabels?.[column] ?? 'e' + '₁₂'[column]} = (
              {matrix.cells.map((row) => String(row[column])).join(', ')})
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function Demonstration({ index, graphOnly }: { index: number; graphOnly: boolean }) {
  const { title, source, frames } = visualDemonstrations[index]
  const playback = usePlayback(frames.length, 0, (step) => dialogueStepDuration(frames[step].text))
  const [camera, setCamera] = useState<GraphSettings>(cameraSettings.defaultView)
  const finalStep = frames.length - 1
  const originalView = playback.index === 0
  const frame = frames[playback.index]
  const transformedGrid = hasTransformedGrid(frame)
  const plots = demonstrationPlots(frame)

  return (
    <>
      <div
        className={
          graphOnly ? 'visual-demonstration-layout graph-only' : 'visual-demonstration-layout'
        }
      >
        {!graphOnly && (
          <nav className="panel visual-demonstration-steps" aria-label="Demonstration steps">
            <h2>Steps</h2>
            <ol>
              {frames.map((step, i) => (
                <li key={step.text}>
                  <button
                    aria-current={i === playback.index ? 'step' : undefined}
                    onClick={() => playback.seek(i)}
                  >
                    {step.title ?? step.text}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <section className="panel" aria-label={title}>
          <div className="graph-caption visual-graph-caption">
            <div className="legend visual-grid-legend">
              <span>
                <i
                  className={transformedGrid ? 'reference-grid-swatch' : undefined}
                  style={{
                    color: transformedGrid
                      ? graphStyle.comparisonReferenceGrid
                      : graphStyle.comparisonGrid,
                    opacity: transformedGrid
                      ? graphStyle.comparisonReferenceOpacity
                      : graphStyle.comparisonActiveOpacity,
                  }}
                />
                Original grid
              </span>
              {transformedGrid && (
                <span>
                  <i
                    style={{
                      color: graphStyle.comparisonGrid,
                      opacity: graphStyle.comparisonActiveOpacity,
                    }}
                  />
                  Transformed grid
                </span>
              )}
            </div>
            <div className="visual-comparison" role="group" aria-label="Compare transformation">
              <button aria-pressed={originalView} onClick={() => playback.seek(0)}>
                Original
              </button>
              <button
                aria-pressed={playback.index === finalStep}
                onClick={() => playback.seek(finalStep)}
              >
                Final
              </button>
            </div>
          </div>
          {!graphOnly && <StepExplanation frame={frame} />}
          <Graph
            plots={plots}
            automatic={2}
            gridTransform={transformedGrid}
            area={Boolean(frame.area)}
            areaReference={Boolean(frame.area)}
            showReferences
            compareGrids
            paused={playback.paused}
            speed={playback.speed}
            settings={camera}
            onSettings={setCamera}
            fitPlots={() => frames.flatMap(demonstrationPlots)}
            annotation={graphOnly ? <StepExplanation frame={frame} /> : undefined}
            hideReferenceLabels
          />
          <CalculationPanel
            playback={playback}
            length={frames.length}
            step={frame}
            scalar={false}
            canReplayAll={false}
            demonstration
            showStepDetail={false}
          />
        </section>
      </div>
      {!graphOnly && (
        <p>
          <a className="secondary" href={source} target="_blank" rel="noreferrer">
            Watch the related 3Blue1Brown lesson ↗
          </a>
        </p>
      )}
    </>
  )
}

export function VisualDemonstrations({ close }: { close: () => void }) {
  const [index, setIndex] = useState(0)
  const [graphOnly, setGraphOnly] = useState(true)
  const [playground, setPlayground] = useState(false)
  return (
    <main className="visual-demonstrations">
      <button className="secondary" onClick={close}>
        Back to Main Menu
      </button>
      <h1>{playground ? 'Matrix Playground' : 'Visual Demonstrations'}</h1>
      {playground ? (
        <>
          <p>
            <button className="secondary" onClick={() => setPlayground(false)}>
              Back to demonstrations
            </button>
          </p>
          <MatrixPlayground />
        </>
      ) : (
        <>
          <div className="visual-demonstration-picker">
            <label>
              Demonstration
              <select value={index} onChange={(event) => setIndex(Number(event.target.value))}>
                {visualDemonstrations.map(({ title }, i) => (
                  <option key={title} value={i}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="secondary"
              aria-pressed={graphOnly}
              onClick={() => setGraphOnly(!graphOnly)}
            >
              Graph only
            </button>
            <button className="secondary" onClick={() => setPlayground(true)}>
              Try a matrix
            </button>
          </div>
          <Demonstration key={index} index={index} graphOnly={graphOnly} />
        </>
      )}
    </main>
  )
}
