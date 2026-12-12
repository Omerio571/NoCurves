import { useEffect, useMemo, useRef, useState } from 'react'
import { Graph } from './Graph.tsx'
import { CalculationPanel } from './CalculationPanel.tsx'
import { CalculationStepPanel } from './CalculationStepPanel.tsx'
import { ObjectCard, EquationCard } from './WorkspacePanel.tsx'
import { ReorderList } from './ReorderList.tsx'
import { copyWorkspaceObject, reorderItems } from './workspaceEditing.ts'
import { renameReference } from './expressionSyntax.ts'
import { SymbolPad } from './SymbolPad.tsx'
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
  suspended?: boolean
}) {
  const [graphFocused, setGraphFocused] = useState(false)
  const [showTools, setShowTools] = useState<boolean>()
  const [symbolTarget, setSymbolTarget] = useState<HTMLInputElement | null>(null)
  const visualization = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!graphFocused) return
    const panel = visualization.current
    let enteredFullscreen = false
    function syncFullscreen() {
      if (document.fullscreenElement === panel) enteredFullscreen = true
      else if (enteredFullscreen) setGraphFocused(false)
    }
    function exitViewportFocus(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      event.preventDefault()
      if (document.fullscreenElement === panel) {
        void document.exitFullscreen().catch(() => {
          if (document.fullscreenElement !== panel) setGraphFocused(false)
        })
      } else {
        setGraphFocused(false)
      }
    }
    syncFullscreen()
    document.addEventListener('fullscreenchange', syncFullscreen)
    document.addEventListener('keydown', exitViewportFocus, true)
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen)
      document.removeEventListener('keydown', exitViewportFocus, true)
    }
  }, [graphFocused])

  async function toggleGraphFocus() {
    const panel = visualization.current
    if (!panel) return
    if (graphFocused) {
      if (document.fullscreenElement === panel) await document.exitFullscreen()
      setGraphFocused(false)
      return
    }
    setGraphFocused(true)
    try {
      await panel.requestFullscreen?.()
    } catch {
      // The fixed panel still fills the browser viewport when fullscreen is unavailable.
    }
  }

  const method = workspace.construction ?? 'components'
  const { seek, manual, index: stepIndex } = playback
  useEffect(() => {
    if (suspended || timeline.length < 2) return
    function navigateStep(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        !(event.target instanceof HTMLElement || event.target instanceof SVGElement) ||
        event.target.closest('input, textarea, select, [contenteditable], dialog, [role="dialog"]')
      )
        return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const next = Math.max(
        0,
        Math.min(timeline.length - 1, stepIndex + (event.key === 'ArrowLeft' ? -1 : 1)),
      )
      if (next !== stepIndex) seek(next)
    }
    document.addEventListener('keydown', navigateStep)
    return () => document.removeEventListener('keydown', navigateStep)
  }, [seek, stepIndex, suspended, timeline.length])
  const frame = timeline[playback.index]
  const previousFrame = timeline[playback.index - 1]
  const equation = guidedDemo ? frame?.equation : (frame?.equation ?? selectedEquation)
  const step = frame?.step
  const showToolbox = !graphFocused && !guidedDemo && (showTools ?? !step)
  const frameMethod = frame?.construction ?? method
  const hiddenEquations = useMemo(
    () => new Set(workspace.equations.filter(({ hidden }) => hidden).map(({ name }) => name)),
    [workspace.equations],
  )
  const scene = useMemo(
    () =>
      makeGraphScene(
        workspace.objects,
        result.values,
        equation,
        step,
        frameMethod,
        instructional,
        hiddenEquations,
      ),
    [workspace.objects, result.values, equation, step, frameMethod, instructional, hiddenEquations],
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
    setShowTools(undefined)
    seek(manual ? 0 : null)
    setReplayAll(false)
    setIncludeDependencies(false)
  }
  function updateEquation(previous: Equation, next: Equation) {
    if (selectedEquation?.name === previous.name) setSelected(next.name)
    if (previous.hidden && !next.hidden && !step) {
      setSelected(next.name)
      setShowTools(false)
    }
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
    <div
      className={graphFocused ? 'studio studio-graph-focus' : 'studio'}
      onFocusCapture={(event) => {
        if (
          event.target instanceof HTMLInputElement &&
          event.target.hasAttribute('data-math-input')
        )
          setSymbolTarget(event.target)
      }}
    >
      <section className="panel workspace">
        <div className="panel-header">
          <h2>Workspace</h2>
        </div>
        <fieldset className="workspace-body workspace-fields">
          <fieldset disabled={Boolean(guidedDemo)} className="workspace-fields">
            <div className="section-label">Objects</div>
            {(['scalar', 'vector', 'matrix', 'variable'] as const).map((kind) => {
              const items = workspace.objects.filter(
                (object) => (object.preset === 'variable' ? 'variable' : object.kind) === kind,
              )
              const title = kind === 'matrix' ? 'Matrices' : objectPresets[kind].label + 's'
              return (
                <section key={kind} className="workspace-object-group" aria-label={title}>
                  <div className="workspace-object-heading">
                    <h3>{title}</h3>
                    <button type="button" className="secondary" onClick={() => addObject(kind)}>
                      + {objectPresets[kind].label}
                    </button>
                  </div>
                  <ReorderList
                    items={items}
                    identify={(item) => item.id}
                    label={(item) => item.kind + ' ' + item.name}
                    move={
                      guidedDemo
                        ? undefined
                        : (from, to) =>
                            updateWorkspace((current) => ({
                              ...current,
                              objects: reorderItems(
                                current.objects,
                                current.objects.findIndex(({ id }) => id === items[from].id),
                                current.objects.findIndex(({ id }) => id === items[to].id),
                              ),
                            }))
                    }
                  >
                    {(object, reorder) => (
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
                        color={
                          graphStyle.objectColors[
                            workspace.objects.indexOf(object) % graphStyle.objectColors.length
                          ]
                        }
                        error={result.errors.get(object.id)}
                        toggleVisibility={() =>
                          updateWorkspace((current) => ({
                            ...current,
                            objects: current.objects.map((item) =>
                              item.id === object.id ? { ...item, hidden: !item.hidden } : item,
                            ),
                          }))
                        }
                        duplicate={() => {
                          const id = crypto.randomUUID()
                          updateWorkspace((current) => ({
                            ...current,
                            objects: copyWorkspaceObject(current, object.id, id),
                          }))
                        }}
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
                </section>
              )
            })}
          </fieldset>
          <div className="equations-heading">
            <div className="section-label">Equations</div>
            <button
              type="button"
              className="secondary"
              disabled={guidedDemo}
              onClick={() => addEquation('expression')}
            >
              + Expression
            </button>
          </div>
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
                  setShowTools(false)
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
                select={(keepCurrentStep) => {
                  setShowTools(false)
                  if (keepCurrentStep && frame?.equation?.name === item.name) return
                  setReplayAll(false)
                  setIncludeDependencies(false)
                  setSelected(item.name)
                  seek(keepCurrentStep || manual ? 0 : null)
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

      <section className="panel visualization" ref={visualization}>
        <div className="panel-header visualization-header">
          <div className="visualization-title">
            <button
              type="button"
              className="graph-focus-button"
              aria-label={graphFocused ? 'Restore workspace layout' : 'Maximize graph'}
              title={graphFocused ? 'Restore workspace layout' : 'Maximize graph'}
              onClick={toggleGraphFocus}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d={
                    graphFocused
                      ? 'M2 5h3V2m9 3h-3V2M2 11h3v3m9-3h-3v3'
                      : 'M2 6V2h4m4 0h4v4M2 10v4h4m4 0h4v-4'
                  }
                />
              </svg>
            </button>
            <h2>Visualization</h2>
          </div>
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
        <div className="visualization-body">
          <Graph
            key={workspace.id}
            plots={scene.motion}
            automatic={scene.dimension}
            gridTransform={scene.grid}
            area={scene.area}
            areaReference={scene.areaReference}
            showReferences={scene.showReferences}
            framingStep={step ? `${equation?.name ?? ''}:${playback.index}` : undefined}
            stepPlots={scene.fit}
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
                      hiddenEquations,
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
              timeline.length > 0 && (
                <CalculationPanel
                  equationName={equation?.name}
                  playback={playback}
                  length={timeline.length}
                  compact
                  showStepDetail={false}
                  scalar={false}
                  demonstration={Boolean(guidedDemo)}
                  canReplayAll={
                    !guidedDemo && workspace.equations.length - hiddenEquations.size > 1
                  }
                  replayAll={replayAll}
                  canIncludeDependencies={
                    !guidedDemo &&
                    related.some(
                      (item) =>
                        !item.hidden &&
                        item !== selectedEquation &&
                        result.calculations.has(item.name),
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
              )
            }
          />
          <aside className="step-sidebar" aria-label="Steps and toolbox">
            {!graphFocused && !guidedDemo && (
              <div className="step-sidebar-tabs" role="group" aria-label="Visualization sidebar">
                <button
                  type="button"
                  aria-pressed={!showToolbox}
                  onClick={() => setShowTools(false)}
                >
                  Steps
                </button>
                <button type="button" aria-pressed={showToolbox} onClick={() => setShowTools(true)}>
                  Toolbox
                </button>
              </div>
            )}
            <div className="step-sidebar-scroll" hidden={showToolbox}>
              {step ? (
                <CalculationStepPanel
                  step={step}
                  previousStep={
                    previousFrame?.equation?.name === equation?.name
                      ? previousFrame?.step
                      : undefined
                  }
                  equation={equation}
                  index={playback.index}
                  length={timeline.length}
                  values={result.values}
                  dependencies={equation ? result.dependencies.get(equation.name) : undefined}
                  fallbackOperands={
                    equation
                      ? stepsByEquation.get(equation.name)?.find((entry) => entry.operands)
                          ?.operands
                      : undefined
                  }
                />
              ) : (
                <p className="empty">Select an equation to see its steps.</p>
              )}
            </div>
            <div className="step-sidebar-scroll" hidden={!showToolbox}>
              <Toolbox addObject={addObject} addEquation={addEquation} explain={openFormula} />
            </div>
          </aside>
        </div>
      </section>
      {!guidedDemo && <SymbolPad target={symbolTarget} />}
    </div>
  )
}
