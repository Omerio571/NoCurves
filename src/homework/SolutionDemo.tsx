import { dialogueStepDuration } from '../config/animation.ts'
import { constructionMethods } from '../vectorConstruction.ts'
import type { ConstructionMethod } from '../vectorConstruction.ts'
import { useMemo, useState } from 'react'
import { CalculationPanel } from '../CalculationPanel.tsx'
import { Graph } from '../Graph.tsx'
import type { GraphSettings } from '../Graph.tsx'
import { makeGraphScene } from '../graphScene.ts'
import { Tutor } from '../Tutor.tsx'
import { ReadValue } from '../WorkspacePanel.tsx'
import { usePlayback } from '../usePlayback.ts'
import type { Question } from './model.ts'
import { makeDemonstration } from './demonstration.ts'

export type TutorSettings = {
  muted: boolean
  volume: number
  onMute: () => void
  onVolume: (volume: number) => void
}

export function SolutionDemo({ question, tutor }: { question: Question; tutor: TutorSettings }) {
  const [method, setMethod] = useState<ConstructionMethod>('components')
  const demo = useMemo(() => makeDemonstration(question, method), [question, method])
  const playback = usePlayback(
    demo.frames.length,
    0,
    (index) => demo.frames[index]?.holdMs ?? dialogueStepDuration(demo.frames[index]?.step.text),
  )
  const [settings, setSettings] = useState<GraphSettings>()
  const frame = demo.frames[playback.index]
  const scene = useMemo(
    () =>
      makeGraphScene(
        question.givens,
        demo.values,
        frame?.equation,
        frame?.step,
        frame?.construction ?? method,
        true,
      ),
    [question.givens, demo.values, frame, method],
  )
  const displayStep = useMemo(() => frame && { ...frame.step, text: '' }, [frame])
  if (!frame)
    return (
      <p role="status">
        This question has no saved explanation or calculation. Open its givens in Sandbox to
        investigate, or add a demonstration in the editor.
      </p>
    )
  const showGraph =
    question.givens.length > 0 && (scene.plots.length > 0 || frame.equation !== undefined)
  return (
    <section className="solution-demo" aria-label="Solution demonstration">
      <div className="tutor-panel">
        <Tutor
          {...tutor}
          dialogue={frame.step.text || frame.step.formula || 'Follow the calculation.'}
          playbackPaused={playback.paused}
          speed={playback.speed}
        />
      </div>
      {question.givens.length > 0 && (
        <div className="demo-givens" aria-label="Given values">
          {question.givens.map((item) => {
            const value = demo.values.get(item.name)
            return (
              value && (
                <div
                  key={item.id}
                  className={
                    frame.highlight?.includes(item.name) ? 'demo-given selected' : 'demo-given'
                  }
                >
                  <b>{item.name} =</b>{' '}
                  <ReadValue
                    cells={value.cells}
                    exact={value.exact}
                    scalar={value.kind === 'scalar'}
                    reference={scene.showReferences}
                    active={frame.highlight?.includes(item.name) ? frame.step.active : undefined}
                  />
                </div>
              )
            )
          })}
        </div>
      )}
      {showGraph && (
        <div className="panel">
          <Graph
            plots={scene.motion}
            automatic={scene.dimension}
            gridTransform={scene.grid}
            area={scene.area}
            areaReference={scene.areaReference}
            showReferences={scene.showReferences}
            guided={playback.playing}
            fitPlots={() =>
              demo.frames
                .flatMap(
                  (frame) =>
                    makeGraphScene(
                      question.givens,
                      demo.values,
                      frame.equation,
                      frame.step,
                      frame.construction ?? method,
                      true,
                    ).fit,
                )
                .concat(scene.fit)
            }
            settings={settings}
            onSettings={setSettings}
            paused={playback.paused}
            speed={playback.speed}
          />
          {scene.vectorSum && (
            <div className="graph-caption">
              <label>
                Construction{' '}
                <select
                  value={method}
                  onChange={(event) => {
                    setMethod(event.target.value as ConstructionMethod)
                    playback.seek(0)
                  }}
                >
                  {constructionMethods.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
      )}
      <CalculationPanel
        playback={playback}
        length={demo.frames.length}
        step={displayStep}
        scalar={
          frame.step.stage === 'result' &&
          demo.values.get(frame.equation?.name ?? '')?.kind === 'scalar'
        }
        canReplayAll={false}
        replayAll={false}
        toggleReplayAll={() => {}}
        demonstration
      />
    </section>
  )
}
