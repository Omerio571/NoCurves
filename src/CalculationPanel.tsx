import { useEffect, useState } from 'react'
import { animation } from './config/animation.ts'
import { useAnimationClock } from './animationClock.ts'
import type { Playback } from './usePlayback.ts'
import type { Step } from './mathObjects.ts'
import { ReadValue } from './WorkspacePanel.tsx'
import { MathFormula } from './MathFormula.tsx'

function StepDetail({
  step,
  scalar,
  playback,
}: {
  step?: Step
  scalar: boolean
  playback: Playback
}) {
  const [elapsed, setElapsed] = useState(0)
  const duration = step?.active ? animation.highlight : animation.step
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    setElapsed(0)
  }, [step])
  useAnimationClock(!reduced && !playback.paused && elapsed < duration, playback.speed, (delta) => {
    setElapsed((previous) => Math.min(duration, previous + delta))
    return true
  })
  const progress = reduced ? 1 : animation.ease(elapsed / duration)
  return (
    <div className="step-detail" aria-live="polite" style={{ opacity: 0.65 + 0.35 * progress }}>
      <p>{step?.text ?? 'Select an equation to inspect its steps.'}</p>
      {step?.formula && <MathFormula text={step.formula} />}
      {step?.cells && (
        <ReadValue
          cells={step.cells}
          active={step.active}
          scalar={scalar}
          exact={step.exact}
          highlight={progress}
        />
      )}
    </div>
  )
}

export function CalculationPanel({
  equationName,
  playback,
  length,
  step,
  scalar,
  canReplayAll,
  canIncludeDependencies,
  includeDependencies,
  toggleDependencies,
  replayAll,
  toggleReplayAll,
  demonstration = false,
  showStepDetail = true,
  compact = false,
}: {
  equationName?: string
  playback: Playback
  length: number
  step?: Step
  scalar: boolean
  canReplayAll: boolean
  canIncludeDependencies?: boolean
  includeDependencies?: boolean
  toggleDependencies?: () => void
  replayAll?: boolean
  toggleReplayAll?: () => void
  demonstration?: boolean
  showStepDetail?: boolean
  compact?: boolean
}) {
  const { index, manual, playing, seek, speed, setSpeed, toggleManual, togglePlay } = playback
  return (
    <div className={compact ? 'calculation calculation-compact' : 'calculation'}>
      <div className="calculation-heading">
        <span className="section-label">
          {demonstration ? 'Solution steps' : 'Calculation'}{' '}
          {equationName && <span className="calculation-equation">{equationName}</span>}{' '}
          {length ? (
            <b>
              {index + 1} / {length}
            </b>
          ) : null}
        </span>
        <div>
          {canIncludeDependencies && (
            <button aria-pressed={includeDependencies} onClick={toggleDependencies}>
              Include dependencies
            </button>
          )}
          {canReplayAll && (
            <button aria-pressed={replayAll} onClick={toggleReplayAll}>
              All equations
            </button>
          )}
          {!demonstration && (
            <button aria-pressed={manual} onClick={toggleManual}>
              Manual
            </button>
          )}
        </div>
      </div>
      {showStepDetail && <StepDetail step={step} scalar={scalar} playback={playback} />}
      <input
        className="timeline"
        aria-label="Calculation timeline"
        type="range"
        min="0"
        max={Math.max(0, length - 1)}
        value={index}
        disabled={length < 2}
        onChange={(event) => seek(Number(event.target.value))}
      />
      <div className="playback">
        <button title="Restart" aria-label="Restart" disabled={!length} onClick={() => seek(0)}>
          ↶
        </button>
        <button
          title="Previous step (←)"
          aria-label="Previous step"
          disabled={index === 0}
          onClick={() => seek(index - 1)}
        >
          ‹
        </button>
        <button
          className="play"
          aria-label={playing ? 'Pause calculation' : 'Play calculation'}
          disabled={!length || manual}
          onClick={togglePlay}
        >
          {playing ? 'Ⅱ' : '▶'}
        </button>
        <button
          title="Next step (→)"
          aria-label="Next step"
          disabled={index >= length - 1}
          onClick={() => seek(index + 1)}
        >
          ›
        </button>
        <label className="speed">
          <span className="sr-only">Playback speed</span>
          <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            {animation.speeds.map((value) => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}
