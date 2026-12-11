import { useMemo } from 'react'
import { Graph } from './Graph.tsx'
import { CalculationPanel } from './CalculationPanel.tsx'
import { ObjectCard, EquationCard, ReadValue } from './WorkspacePanel.tsx'
import { ReorderList } from './ReorderList.tsx'
import { reorderItems } from './workspaceEditing.ts'
import { renameReference } from './expressionSyntax.ts'
import { applyDraggedCoordinates } from './coordinateSnap.ts'
import { graphStyle } from './config/graph.ts'
import type { DragPrecision } from './config/dragPrecision.ts'
import { constructionMethods } from './vectorConstruction.ts'
import type { ConstructionMethod } from './vectorConstruction.ts'
import { objectPresets } from './objectPresets.ts'
import type { ObjectPreset } from './objectPresets.ts'
import { operations } from './operationDefinitions.ts'
import { Toolbox } from './Toolbox.tsx'
import { makeGraphScene } from './graphScene.ts'
import type { evaluate } from './evaluation.ts'
import type { Equation, Operation, Step } from './mathObjects.ts'
import type { Playback } from './usePlayback.ts'
import type { Workspace } from './storage.ts'

type StudioFrame = {
  equation?: Equation
  step: Step
  localIndex?: number
  construction?: ConstructionMethod
  highlight?: string[]
}

export function MathStudio({
  workspace,
  updateWorkspace,
  result,
  selectedEquation,
  stepsByEquation,
  related,
  timeline,
  playback,
  setSelected,
  replayAll,
  setReplayAll,
  includeDependencies,
  setIncludeDependencies,
  openFormula,
  dragPrecision,
  setDragPrecision,
  givenIds,
  guidedDemo = false,
  instructional = false,
  guideCamera = false,
  suspended = false,
}: {
  workspace: Workspace
  updateWorkspace: (change: (workspace: Workspace) => Workspace) => void
  result: ReturnType<typeof evaluate>
  selectedEquation?: Equation
  stepsByEquation: Map<string, Step[]>
  related: Equation[]
  timeline: StudioFrame[]
  playback: Playback
  setSelected: (name: string) => void
  replayAll: boolean
  setReplayAll: (value: boolean) => void
  includeDependencies: boolean
  setIncludeDependencies: (value: boolean) => void
  openFormula: (id: string) => void
  dragPrecision: DragPrecision
  setDragPrecision: (value: DragPrecision) => void
  givenIds?: Set<string>
  guidedDemo?: boolean
  instructional?: boolean
  guideCamera?: boolean
  suspended?: boolean
}) {
  const method = workspace.construction ?? 'components'
  const { seek, manual } = playback
  const frame = timeline[playback.index]
  const equation = guidedDemo ? frame?.equation : (frame?.equation ?? selectedEquation)
  const step = frame?.step
  const frameMethod = frame?.construction ?? method
  const scene = useMemo(
    () =>
      makeGraphScene(workspace.objects, result.values, equation, step, frameMethod, instructional),
    [workspace.objects, result.values, equation, step, frameMethod, instructional],
  )
  const guidedBreakdowns = guidedDemo
    ? timeline.reduce((groups, entry, index) => {
        const name = entry.equation?.name
        if (name) {
          const group = groups.get(name) ?? []
          group.push({ step: entry.step, index })
          groups.set(name, group)
        }
        return groups
      }, new Map<string, { step: Step; index: number }[]>())
    : undefined
  function uniqueName(candidates: string[]) {
    const used = new Set([...workspace.objects, ...workspace.equations].map((item) => item.name))
    return (
      candidates.find((name) => !used.has(name)) ??
      Array.from({ length: used.size + 1 }, (_, i) => candidates[0] + (i + 1)).find(
        (name) => !used.has(name),
      )!
    )
  }
  function addObject(key: ObjectPreset) {
    const id = crypto.randomUUID()
    const { kind, names, cells } = objectPresets[key]
    const name = uniqueName(names)
    const preset = key === 'variable' || key === 'identity' ? key : undefined
    updateWorkspace((current) => ({
      ...current,
      objects: [...current.objects, { id, name, kind, cells, preset }],
    }))
  }

  function addEquation(op: Operation) {
    const definition = operations.find((item) => item.id === op)!
    const inputs = definition.inputs
    const available = inputs.map((kinds) =>
      [...result.values].filter(([, value]) => kinds.includes(value.kind)).map(([name]) => name),
    )
    const a = op === 'expression' ? '' : (available[0][0] ?? '')
    const b = available[1]?.find((name) => name !== a) ?? available[1]?.[0] ?? ''
    const c = available[2]?.[0]
    const name = uniqueName(['w', 'r', 'q'])
    updateWorkspace((current) => ({
      ...current,
      equations: [...current.equations, { name, op, a, b, c }],
    }))
    setSelected(name)
    seek(manual ? 0 : null)
    setReplayAll(false)
    setIncludeDependencies(false)
  }
  function updateEquation(previous: Equation, next: Equation) {
    if (selectedEquation?.name === previous.name) setSelected(next.name)
    updateWorkspace((current) => ({
      ...current,
      objects:
        previous.name === next.name
          ? current.objects
          : current.objects.map((item) => ({
              ...item,
              cells: item.cells.map((row) =>
                row.map((cell) => renameReference(cell, previous.name, next.name)),
              ),
            })),
      equations: current.equations.map((item) =>
        item === previous
          ? next
          : {
              ...item,
              a: renameReference(item.a, previous.name, next.name),
              b: renameReference(item.b, previous.name, next.name),
              c: item.c && renameReference(item.c, previous.name, next.name),
            },
      ),
    }))
  }
  return (
    <div className="studio">
      <section className="panel workspace">
        <div className="panel-header">
          <h2>Workspace</h2>
          <span className="panel-icon" aria-hidden="true">
            ≡
          </span>
        </div>
        <fieldset className="workspace-body homework-work-fields">
          <fieldset disabled={Boolean(guidedDemo)} className="homework-work-fields">
            <div className="section-label">Objects</div>
            <div className="add-objects">
              {(['scalar', 'vector', 'matrix'] as const).map((kind) => (
                <button key={kind} onClick={() => addObject(kind)}>
                  + {kind[0].toUpperCase() + kind.slice(1)}
                </button>
              ))}
            </div>
            {workspace.objects.length === 0 && (
              <p className="empty">Add a scalar, vector, or matrix to start.</p>
            )}
            <ReorderList
              items={workspace.objects}
              identify={(item) => item.id}
              label={(item) => item.kind + ' ' + item.name}
              move={
                guidedDemo
                  ? undefined
                  : (from, to) =>
                      updateWorkspace((current) => ({
                        ...current,
                        objects: reorderItems(current.objects, from, to),
                      }))
              }
            >
              {(object, reorder, i) => (
                <ObjectCard
                  reorder={reorder}
                  object={object}
                  given={givenIds?.has(object.id)}
                  cueHighlighted={frame?.highlight?.includes(object.name)}
                  reference={scene.showReferences}
                  activeCells={step?.operandFocus?.filter(
                    (focus) =>
                      [equation?.a, equation?.b, equation?.c][focus.operand] === object.name,
                  )}
                  activeComponent={
                    !step?.operandFocus &&
                    object.kind === 'vector' &&
                    (equation?.a === object.name || equation?.b === object.name)
                      ? (step?.visual?.axis ?? (step?.arrows ? step.active?.[0] : undefined))
                      : undefined
                  }
                  color={graphStyle.objectColors[i % graphStyle.objectColors.length]}
                  error={result.errors.get(object.id)}
                  remove={() =>
                    updateWorkspace((current) => ({
                      ...current,
                      objects: current.objects.filter((item) => item.id !== object.id),
                    }))
                  }
                  update={(next) =>
                    updateWorkspace((current) => ({
                      ...current,
                      objects: current.objects.map((item) => {
                        if (item.id === object.id) return next
                        if (object.kind !== 'scalar' || object.name === next.name) return item
                        return {
                          ...item,
                          cells: item.cells.map((row) =>
                            row.map((cell) => renameReference(cell, object.name, next.name)),
                          ),
                        }
                      }),
                      equations: current.equations.map((item) => ({
                        ...item,
                        a: renameReference(item.a, object.name, next.name),
                        b: renameReference(item.b, object.name, next.name),
                        c: item.c && renameReference(item.c, object.name, next.name),
                      })),
                    }))
                  }
                />
              )}
            </ReorderList>
          </fieldset>
          <div className="section-label equations-label">Equations</div>
          {workspace.equations.length === 0 && (
            <p className="empty">Choose an operation from the toolbox.</p>
          )}
          <ReorderList
            items={workspace.equations}
            identify={(_, index) => index}
            label={(item) => 'equation ' + item.name}
            move={
              guidedDemo
                ? undefined
                : (from, to) => {
                    if (selectedEquation) setSelected(selectedEquation.name)
                    if (replayAll) seek(0)
                    updateWorkspace((current) => ({
                      ...current,
                      equations: reorderItems(current.equations, from, to),
                    }))
                  }
            }
          >
            {(item, reorder) => (
              <EquationCard
                reorder={reorder}
                objectNames={workspace.objects.map((object) => object.name)}
                equation={item}
                explain={openFormula}
                values={result.values}
                selected={equation === item}
                readOnly={Boolean(guidedDemo)}
                steps={
                  guidedDemo
                    ? (guidedBreakdowns?.get(item.name)?.map((entry) => entry.step) ?? [])
                    : (stepsByEquation.get(item.name) ?? [])
                }
                activeStep={
                  guidedDemo
                    ? guidedBreakdowns
                        ?.get(item.name)
                        ?.findIndex((entry) => entry.index === playback.index)
                    : frame?.equation === item && 'localIndex' in frame
                      ? frame.localIndex
                      : undefined
                }
                chooseStep={(index) => {
                  if (guidedDemo) {
                    const entry = guidedBreakdowns?.get(item.name)?.[index]
                    if (entry) seek(entry.index)
                    return
                  }
                  const inTimeline = timeline.findIndex(
                    (entry) => entry.equation === item && entry.localIndex === index,
                  )
                  if (inTimeline >= 0) seek(inTimeline)
                  else {
                    setSelected(item.name)
                    setReplayAll(false)
                    setIncludeDependencies(false)
                    seek(index)
                  }
                }}
                error={result.errors.get(item.name)}
                select={() => {
                  setReplayAll(false)
                  setIncludeDependencies(false)
                  setSelected(item.name)
                  seek(manual ? 0 : null)
                }}
                update={(next) => updateEquation(item, next)}
                remove={() =>
                  updateWorkspace((current) => ({
                    ...current,
                    equations: current.equations.filter((candidate) => candidate !== item),
                  }))
                }
              />
            )}
          </ReorderList>
        </fieldset>
      </section>

      <section className="panel visualization">
        <div className="panel-header visualization-header">
          <h2>Visualization</h2>
          <span className="live">
            <i /> LIVE GRAPH
          </span>
          <div className="visualization-header-tools">
            <div className="legend">
              {scene.plots
                .filter((item) => item.role !== 'outline')
                .map((item) => (
                  <span key={item.name}>
                    <i style={{ background: item.color }} />
                    {item.name}
                  </span>
                ))}
            </div>
            {scene.vectorSum && (
              <select
                aria-label="Vector construction"
                value={method}
                onChange={(event) => {
                  seek(0)
                  updateWorkspace((item) => ({
                    ...item,
                    construction: event.target.value as ConstructionMethod,
                  }))
                }}
              >
                {constructionMethods.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
        <Graph
          key={workspace.id}
          plots={scene.motion}
          automatic={scene.dimension}
          gridTransform={scene.grid}
          area={scene.area}
          areaReference={scene.areaReference}
          showReferences={scene.showReferences}
          annotation={
            step ? (
              <div className="visual-step-explanation calculation-graph-note">
                <p>{step.text}</p>
                {step.formula && <div className="formula">{step.formula}</div>}
                {step.cells && (
                  <ReadValue
                    cells={step.cells}
                    active={step.active}
                    exact={step.exact}
                    scalar={
                      step.stage === 'result' &&
                      result.values.get(equation?.name ?? '')?.kind === 'scalar'
                    }
                  />
                )}
              </div>
            ) : undefined
          }
          guided={(guidedDemo || guideCamera) && playback.playing && !suspended}
          fitPlots={() =>
            timeline
              .flatMap(
                (frame) =>
                  makeGraphScene(
                    workspace.objects,
                    result.values,
                    frame.equation,
                    frame.step,
                    frame.construction ?? method,
                    instructional,
                  ).fit,
              )
              .concat(scene.fit)
          }
          paused={playback.paused || suspended}
          suspended={suspended}
          speed={playback.speed}
          settings={workspace.graph}
          onSettings={(graph) => updateWorkspace((item) => ({ ...item, graph }))}
          dragPrecision={
            guidedDemo
              ? undefined
              : {
                  value: dragPrecision,
                  set: setDragPrecision,
                }
          }
          onMove={
            guidedDemo
              ? undefined
              : (id, changes) =>
                  updateWorkspace((current) => ({
                    ...current,
                    objects: current.objects.map((item) =>
                      item.id === id ? applyDraggedCoordinates(item, changes) : item,
                    ),
                  }))
          }
          playbackControls={
            <CalculationPanel
              equationName={equation?.name}
              playback={playback}
              length={timeline.length}
              compact
              showStepDetail={false}
              scalar={false}
              demonstration={Boolean(guidedDemo)}
              canReplayAll={!guidedDemo && workspace.equations.length > 1}
              replayAll={replayAll}
              canIncludeDependencies={
                !guidedDemo &&
                related.some(
                  (item) => item !== selectedEquation && result.calculations.has(item.name),
                )
              }
              includeDependencies={includeDependencies}
              toggleDependencies={() => {
                setReplayAll(false)
                setIncludeDependencies(!includeDependencies)
                seek(0)
              }}
              toggleReplayAll={() => {
                setReplayAll(!replayAll)
                setIncludeDependencies(false)
                seek(0)
              }}
            />
          }
        />
      </section>

      {guidedDemo ? (
        <fieldset disabled className="homework-work-fields">
          <Toolbox addObject={addObject} addEquation={addEquation} explain={openFormula} />
        </fieldset>
      ) : (
        <Toolbox addObject={addObject} addEquation={addEquation} explain={openFormula} />
      )}
    </div>
  )
}
