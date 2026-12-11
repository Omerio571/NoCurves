import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Graph } from './Graph.tsx'
import { constructionMethods, constructionSteps } from './vectorConstruction.ts'
import type { ConstructionMethod } from './vectorConstruction.ts'
import { makeGraphScene } from './graphScene.ts'
import { graphStyle } from './config/graph.ts'
import { readDragPrecision } from './config/dragPrecision.ts'
import { applyDraggedCoordinates } from './coordinateSnap.ts'
import { dialogueStepDuration } from './config/animation.ts'
import { tutorAudio } from './config/audio.ts'
import { Toolbox } from './Toolbox.tsx'
import { formulas } from './formulas.ts'
import { objectPresets } from './objectPresets.ts'
import type { ObjectPreset } from './objectPresets.ts'
import { usePlayback } from './usePlayback.ts'
import { CalculationPanel } from './CalculationPanel.tsx'
import { lessons, stages } from './lessons.ts'
import { evaluate, operations } from './math.ts'
import type { Equation, Operation } from './math.ts'
import { useWorkspace } from './useWorkspace.ts'
import { FloatingTutor } from './FloatingTutor.tsx'
import { EquationCard, ObjectCard } from './WorkspacePanel.tsx'
import { emptyHomework, recordHomeworkAttempt, sectionCompletion } from './homework/completion.ts'
import { vectorAdditionQuestions } from './homework/vectorAddition.ts'
import { FormulaExplanation } from './FormulaExplanation.tsx'
import { Homework } from './homework/Homework.tsx'
import { equivalentAnswer, grade, gradeWorkspaceValue } from './homework/validation.ts'
import { QuestionPanel } from './homework/QuestionPanel.tsx'
import { makeDemonstration } from './homework/demonstration.ts'
import { difficulties } from './homework/model.ts'
import type { Question } from './homework/model.ts'
import {
  initialQuestionWorkspace,
  storeSubmission,
  updateHomeworkWork,
} from './homework/workspace.ts'
import type { HomeworkSubmission, HomeworkWork } from './homework/workspace.ts'
import type { Workspace } from './storage.ts'
import { playTutorSyllable, setTutorAudioVolume, unlockTutorAudio } from './tutorSound.ts'
import { renameReference } from './expressionSyntax.ts'
import './style.css'
import './homework/homework.css'

function App() {
  const {
    data,
    setData,
    saved,
    lesson,
    lessonState,
    inLesson,
    workspace: baseWorkspace,
    changeMode,
    updateWorkspace: updateBaseWorkspace,
    addWorkspace,
  } = useWorkspace()
  const shelf = data.homework ?? emptyHomework
  const questionList = [...vectorAdditionQuestions, ...shelf.questions].sort(
    (a, b) => difficulties.indexOf(a.difficulty) - difficulties.indexOf(b.difficulty),
  )
  const question =
    data.mode === 'homework'
      ? questionList.find((item) => item.id === data.homeworkQuestion)
      : undefined
  const questionIndex = question ? questionList.indexOf(question) : -1
  const work = question ? shelf.work?.[question.id] : undefined
  const [demoWorkspace, setDemoWorkspace] = useState<Workspace>()
  const [beforeDemo, setBeforeDemo] = useState<HomeworkWork['calculation']>()
  const [selected, setSelected] = useState(work?.calculation?.selected ?? '')
  const [replayAll, setReplayAll] = useState(work?.calculation?.replayAll ?? false)
  const initialWork = useMemo(() => question && initialQuestionWorkspace(question), [question])
  const workspace = demoWorkspace ?? work?.workspace ?? initialWork ?? baseWorkspace
  function changeWork(change: (work: HomeworkWork) => HomeworkWork) {
    if (!question) return
    setData((current) => ({
      ...current,
      homework: updateHomeworkWork(current.homework ?? emptyHomework, question, change),
    }))
  }
  function updateWorkspace(change: (workspace: Workspace) => Workspace) {
    if (demoWorkspace) setDemoWorkspace((current) => current && change(current))
    else if (question)
      changeWork((current) => ({ ...current, workspace: change(current.workspace) }))
    else updateBaseWorkspace(change)
  }
  const [answers, setAnswers] = useState<string[]>([])
  const [feedback, setFeedback] = useState('')
  const [formulaHelp, setFormulaHelp] = useState<string>()
  const [hint, setHint] = useState(false)
  const [tutorMinimized, setTutorMinimized] = useState(false)
  const [homeworkHint, setHomeworkHint] = useState<string>()
  const [sandboxTutor, setSandboxTutor] = useState(false)
  const method = workspace.construction ?? 'components'
  const result = useMemo(
    () => evaluate(workspace.objects, workspace.equations),
    [workspace.objects, workspace.equations],
  )
  const selectedEquation =
    workspace.equations.find((item) => item.name === selected) ?? workspace.equations.at(-1)
  const independentTimeline = (
    replayAll ? workspace.equations : selectedEquation ? [selectedEquation] : []
  ).flatMap((equation) =>
    (result.calculations.has(equation.name)
      ? constructionSteps(equation, result.calculations.get(equation.name)!, method)
      : []
    ).map((step) => ({ equation, step })),
  )
  const guidedDemo = useMemo(
    () => (question && demoWorkspace ? makeDemonstration(question, method) : undefined),
    [question, Boolean(demoWorkspace), method],
  )
  const timeline = guidedDemo?.frames ?? independentTimeline
  const playback = usePlayback(
    timeline.length,
    null,
    guidedDemo ? (index) => dialogueStepDuration(guidedDemo.frames[index]?.step.text) : undefined,
    work?.calculation?.playback,
  )
  const { seek, manual } = playback
  const frame = timeline[playback.index]
  const equation = guidedDemo ? frame?.equation : (frame?.equation ?? selectedEquation)
  const step = frame?.step
  const showResult = step?.stage === 'result'
  const instructional = inLesson || Boolean(guidedDemo) || playback.inspecting
  const scene = useMemo(
    () => makeGraphScene(workspace.objects, result.values, equation, step, method, instructional),
    [workspace.objects, result.values, equation, step, method, instructional],
  )
  const stage = lessonState.stage
  const tutor = {
    muted: data.muted,
    volume: data.volume ?? tutorAudio.defaultVolume,
    onMute: () => setData((current) => ({ ...current, muted: !current.muted })),
    onVolume: (volume: number) => setData((current) => ({ ...current, volume })),
  }
  const tutorDialogue = inLesson
    ? lesson.dialogue[stage]
    : guidedDemo
      ? step
        ? step.text || step.formula || 'Follow the calculation.'
        : 'This question has no authored solution. Return to your workspace to continue exploring.'
      : question
        ? homeworkHint
        : data.mode === 'sandbox' && sandboxTutor
          ? 'Start with an object or a formula from the toolbox. Choose an equation to step through its calculation.'
          : undefined

  const calculation = () => ({ selected, replayAll, playback: playback.bookmark() })
  useEffect(() => {
    if (!question || demoWorkspace) return
    const bookmark = {
      cursor: playback.cursor,
      speed: playback.speed,
      manual: playback.manual,
      paused: playback.paused || playback.playing,
    }
    setData((current) => {
      const latest = current.homework ?? emptyHomework
      const stored = latest.work?.[question.id]?.calculation
      if (
        stored &&
        stored.selected === selected &&
        stored.replayAll === replayAll &&
        stored.playback.cursor === bookmark.cursor &&
        stored.playback.speed === bookmark.speed &&
        stored.playback.manual === bookmark.manual &&
        stored.playback.paused === bookmark.paused
      )
        return current
      return {
        ...current,
        homework: updateHomeworkWork(latest, question, (item) => ({
          ...item,
          calculation: { selected, replayAll, playback: bookmark },
        })),
      }
    })
  }, [
    question,
    demoWorkspace,
    selected,
    replayAll,
    playback.cursor,
    playback.speed,
    playback.manual,
    playback.paused,
    playback.playing,
    setData,
  ])
  function restoreWork(saved?: HomeworkWork['calculation']) {
    setSelected(saved?.selected ?? '')
    setReplayAll(saved?.replayAll ?? false)
    playback.restore(saved?.playback)
  }
  function moveToQuestion(next?: Question) {
    setHomeworkHint(undefined)
    const checkpoint = beforeDemo ?? calculation()
    setData((current) => {
      const existing = current.homework ?? emptyHomework
      let homework = question
        ? updateHomeworkWork(existing, question, (item) => ({ ...item, calculation: checkpoint }))
        : existing
      if (next) homework = updateHomeworkWork(homework, next, (item) => item)
      return { ...current, homework, homeworkQuestion: next?.id, mode: 'homework' }
    })
    setDemoWorkspace(undefined)
    setBeforeDemo(undefined)
    restoreWork(next ? shelf.work?.[next.id]?.calculation : undefined)
  }
  function beginDemonstration() {
    if (!question) return
    setHomeworkHint(undefined)
    setTutorMinimized(false)
    const checkpoint = calculation()
    changeWork((item) => ({ ...item, calculation: checkpoint }))
    setBeforeDemo(checkpoint)
    setDemoWorkspace(initialQuestionWorkspace(question, true))
    restoreWork()
    playback.seek(0)
  }
  function returnToWork() {
    setDemoWorkspace(undefined)
    restoreWork(beforeDemo)
    setBeforeDemo(undefined)
  }
  function submitHomework(answer: HomeworkSubmission) {
    if (!question) return
    const feedback =
      typeof answer === 'number' || Array.isArray(answer)
        ? grade(question, answer)
        : gradeWorkspaceValue(question, answer.value)
    const workWithAnswer = updateHomeworkWork(shelf, question, (item) => ({
      ...item,
      submission: storeSubmission(answer),
      feedback,
    }))
    const next =
      feedback === 'correct' || feedback === 'incorrect'
        ? recordHomeworkAttempt(
            workWithAnswer,
            question,
            feedback === 'correct',
            vectorAdditionQuestions.includes(question),
          )
        : workWithAnswer
    setData((current) => ({ ...current, homework: next }))
    if (
      !tutor.muted &&
      sectionCompletion(vectorAdditionQuestions, shelf).state !== 'Mastered' &&
      sectionCompletion(vectorAdditionQuestions, next).state === 'Mastered'
    ) {
      void unlockTutorAudio().then((ready) => {
        if (ready) {
          setTutorAudioVolume(tutor.volume)
          playTutorSyllable(4)
        }
      })
    }
  }
  function leaveWorkspace(mode: 'sandbox' | 'lesson' | 'homework') {
    if (data.mode === mode) return
    setHomeworkHint(undefined)
    setSandboxTutor(false)
    if (mode === 'lesson') setTutorMinimized(false)
    if (question) {
      const snapshot = beforeDemo ?? calculation()
      changeWork((item) => ({ ...item, calculation: snapshot }))
      setDemoWorkspace(undefined)
      setBeforeDemo(undefined)
    }
    const resumed =
      mode === 'homework' ? shelf.work?.[data.homeworkQuestion ?? '']?.calculation : undefined
    restoreWork(resumed)
    changeMode(mode)
  }
  function openFormula(id: string) {
    if (playback.playing) playback.togglePlay()
    setFormulaHelp(id)
  }

  function resetPlayback() {
    setSelected('')
    playback.reset()
    setReplayAll(false)
  }
  function setStage(next: number) {
    setFeedback('')
    setHint(false)
    setData((current) => ({
      ...current,
      lessons: current.lessons.map((item, i) =>
        i === current.lesson ? { ...item, stage: next } : item,
      ),
    }))
    seek(next === 1 ? 0 : next === 2 && !manual ? null : playback.index)
    if (next === 1) setReplayAll(false)
  }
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

  function addEquation(op: Operation, formulaId?: string) {
    const definition = operations.find((item) => item.id === op)!
    const inputs = formulas.find((item) => item.id === formulaId)?.inputs ?? definition.inputs
    const available = inputs.map((kinds) =>
      [...result.values].filter(([, value]) => kinds.includes(value.kind)).map(([name]) => name),
    )
    const a = op === 'expression' ? '' : (available[0][0] ?? '')
    const b = available[1]?.find((name) => name !== a) ?? available[1]?.[0] ?? ''
    const c = available[2]?.[0]
    const name = uniqueName(['w', 'r', 'q'])
    updateWorkspace((current) => ({
      ...current,
      equations: [...current.equations, { name, op, a, b, c, formulaId }],
    }))
    setSelected(name)
    seek(manual ? 0 : null)
    setReplayAll(false)
  }
  function updateEquation(previous: Equation, next: Equation) {
    if (selected === previous.name) setSelected(next.name)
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
  function checkAnswer() {
    try {
      const correct = equivalentAnswer(
        lesson.answer.length === 1 ? 'Number or expression' : 'Vector',
        lesson.answer.map((_, i) => [answers[i] ?? '']),
        lesson.answer.map((value) => [value]),
      )
      setFeedback(correct ? 'Correct! Lesson complete.' : lesson.retry)
      if (correct)
        setData((current) => ({
          ...current,
          lessons: current.lessons.map((item, i) =>
            i === current.lesson ? { ...item, complete: true } : item,
          ),
        }))
    } catch {
      setFeedback('Enter a number or fraction in each answer box.')
    }
  }

  return (
    <>
      <header className="topbar">
        <a className="brand" href="./">
          <span className="brand-mark">∠</span>
          <span>
            no<span className="brand-space"> </span>curves<span className="brand-dot">.</span>
          </span>
        </a>
        <nav aria-label="Application mode">
          <button
            aria-pressed={inLesson}
            onClick={() => {
              leaveWorkspace('lesson')
            }}
          >
            Lesson
          </button>
          <button
            aria-pressed={data.mode === 'sandbox'}
            onClick={() => {
              leaveWorkspace('sandbox')
            }}
          >
            Sandbox
          </button>
          <button
            aria-pressed={data.mode === 'homework'}
            onClick={() => {
              leaveWorkspace('homework')
            }}
          >
            Homework
          </button>
        </nav>
        {data.mode === 'sandbox' && !sandboxTutor && (
          <button
            className="secondary"
            onClick={() => {
              setSandboxTutor(true)
              setTutorMinimized(false)
            }}
          >
            Ask Professor Lambda
          </button>
        )}
        <span className={'save-status ' + (saved ? '' : 'save-error')}>
          <i />
          {saved ? 'Saved locally' : 'Local storage unavailable'}
        </span>
      </header>
      {data.mode === 'homework' && !question ? (
        <Homework
          shelf={data.homework}
          save={(homework) => setData((current) => ({ ...current, homework }))}
          openQuestion={moveToQuestion}
        />
      ) : (
        <main className={question ? 'homework-studio' : undefined}>
          {question ? (
            <QuestionPanel
              key={question.id}
              question={question}
              index={questionIndex}
              total={questionList.length}
              progress={sectionCompletion(vectorAdditionQuestions, shelf)}
              work={work}
              results={
                new Map(
                  [...result.calculations].map(([name, calculation]) => [name, calculation.value]),
                )
              }
              overview={() => moveToQuestion()}
              previous={() => moveToQuestion(questionList[questionIndex - 1])}
              next={() => moveToQuestion(questionList[questionIndex + 1])}
              reset={() => {
                changeWork((item) => ({
                  ...item,
                  workspace: initialQuestionWorkspace(question),
                  calculation: undefined,
                }))
                restoreWork()
              }}
              demonstrate={beginDemonstration}
              returnToWork={returnToWork}
              update={(answer) => changeWork((item) => ({ ...item, answer, feedback: undefined }))}
              submit={submitHomework}
              guided={Boolean(guidedDemo)}
              showHint={(message) => {
                setHomeworkHint(message)
                setTutorMinimized(false)
              }}
            />
          ) : (
            <section className="heading">
              <div>
                <div className="module-select">
                  {inLesson ? (
                    <>
                      <span className="mode-tag">LESSON {lesson.number}</span>
                      <label className="sr-only" htmlFor="module">
                        Choose a lesson
                      </label>
                      <select
                        id="module"
                        value={data.lesson}
                        onChange={(event) => {
                          const index = Number(event.target.value)
                          resetPlayback()
                          setAnswers([])
                          setFeedback('')
                          setHint(false)
                          setData((current) => ({ ...current, lesson: index }))
                        }}
                      >
                        {lessons.map((item, i) => (
                          <option value={i} key={item.id}>
                            {item.title}
                            {item.id === 'vectors' &&
                              ' · Homework ' +
                                sectionCompletion(vectorAdditionQuestions, data.homework).state}
                            {data.lessons[i].complete ? ' ✓' : ''}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <>
                      <span className="mode-tag">SANDBOX</span>
                      <select
                        aria-label="Load workspace"
                        value={data.sandbox}
                        onChange={(event) => {
                          const id = event.target.value
                          resetPlayback()
                          setData((current) => ({ ...current, sandbox: id }))
                        }}
                      >
                        {data.workspaces.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.title || 'Untitled workspace'}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
                {inLesson ? (
                  <h1>
                    {lesson.title}
                    <span>.</span>
                  </h1>
                ) : (
                  <h1>
                    <input
                      aria-label="Workspace title"
                      value={workspace.title}
                      onChange={(event) =>
                        updateWorkspace((item) => ({ ...item, title: event.target.value }))
                      }
                      placeholder="Untitled workspace"
                    />
                    <span>.</span>
                  </h1>
                )}
                <p>
                  {inLesson
                    ? lesson.summary
                    : 'Build equations and explore the geometry behind your calculations.'}
                </p>
              </div>
              <button
                className="secondary action"
                onClick={() => {
                  if (inLesson) seek(playback.index)
                  else resetPlayback()
                  addWorkspace(inLesson ? workspace : undefined)
                }}
              >
                {inLesson ? 'Open in Sandbox ↗' : '+ New workspace'}
              </button>
            </section>
          )}
          {inLesson && (
            <div className="stages" aria-label="Lesson stages">
              {stages.map((title, i) => (
                <button
                  key={title}
                  aria-current={stage === i ? 'step' : undefined}
                  onClick={() => setStage(i)}
                >
                  <span>{i + 1}</span>
                  {title}
                  {i === 3 && lessonState.complete && ' ✓'}
                </button>
              ))}
            </div>
          )}

          {inLesson && (
            <section className="lesson-actions" aria-label="Lesson actions">
              {stage > 0 && (
                <button className="secondary" onClick={() => setStage(stage - 1)}>
                  Previous
                </button>
              )}
              {stage < 3 ? (
                <button className="primary continue" onClick={() => setStage(stage + 1)}>
                  Continue to {stages[stage + 1]} <span>→</span>
                </button>
              ) : null}
              {stage === 3 && (
                <form
                  className="practice"
                  onSubmit={(event) => {
                    event.preventDefault()
                    checkAnswer()
                  }}
                >
                  <h2>{lesson.question}</h2>
                  <div className="practice-inputs">
                    {lesson.answer.map((_, i) => (
                      <input
                        key={i}
                        aria-label={'Answer ' + (i + 1)}
                        placeholder={lesson.answer.length > 1 ? 'xy'[i] : 'Answer'}
                        value={answers[i] ?? ''}
                        onChange={(event) =>
                          setAnswers((current) => {
                            const next = [...current]
                            next[i] = event.target.value
                            return next
                          })
                        }
                      />
                    ))}
                    <button className="primary">Check answer</button>
                    <button
                      type="button"
                      className="secondary"
                      aria-expanded={hint}
                      onClick={() => setHint(!hint)}
                    >
                      Hint
                    </button>
                  </div>
                  {hint && <p>{lesson.hint}</p>}
                  {feedback && <p role="status">{feedback}</p>}
                </form>
              )}
            </section>
          )}
          <div className="studio">
            <section className="panel workspace">
              <div className="panel-header">
                <h2>Workspace</h2>
                <span className="panel-icon" aria-hidden="true">
                  ≡
                </span>
              </div>
              <fieldset
                className="workspace-body homework-work-fields"
                disabled={Boolean(guidedDemo)}
              >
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
                {workspace.objects.map((object, i) => (
                  <ObjectCard
                    key={object.id}
                    object={object}
                    given={question?.givens.some((item) => item.id === object.id)}
                    reference={scene.showReferences}
                    activeComponent={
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
                ))}
                <div className="section-label equations-label">Equations</div>
                {workspace.equations.length === 0 && (
                  <p className="empty">Choose an operation from the toolbox.</p>
                )}
                {workspace.equations.map((item, i) => (
                  <EquationCard
                    key={i}
                    equation={item}
                    explain={openFormula}
                    values={
                      new Map(
                        [...result.values].filter(
                          ([name]) =>
                            !workspace.equations
                              .slice(i + 1)
                              .some((candidate) => candidate.name === name),
                        ),
                      )
                    }
                    selected={equation === item}
                    visible={(!manual && equation !== item) || (equation === item && showResult)}
                    error={result.errors.get(item.name)}
                    select={() => {
                      setReplayAll(false)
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
                ))}
              </fieldset>
            </section>

            <section className="panel visualization">
              <div className="panel-header">
                <h2>Visualization</h2>
                <span className="live">
                  <i /> LIVE GRAPH
                </span>
              </div>
              <Graph
                key={workspace.id}
                plots={scene.motion}
                automatic={scene.dimension}
                gridTransform={scene.grid}
                area={scene.area}
                areaReference={scene.areaReference}
                showReferences={scene.showReferences}
                guided={(Boolean(guidedDemo) || (inLesson && stage === 1)) && playback.playing}
                fitPlots={() =>
                  timeline
                    .flatMap(
                      (frame) =>
                        makeGraphScene(
                          workspace.objects,
                          result.values,
                          frame.equation,
                          frame.step,
                          method,
                          instructional,
                        ).fit,
                    )
                    .concat(scene.fit)
                }
                paused={playback.paused}
                speed={playback.speed}
                settings={workspace.graph}
                onSettings={(graph) => updateWorkspace((item) => ({ ...item, graph }))}
                dragPrecision={
                  guidedDemo
                    ? undefined
                    : {
                        value: readDragPrecision(data.dragPrecision),
                        set: (dragPrecision) =>
                          setData((current) => ({ ...current, dragPrecision })),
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
              />
              <div className="graph-caption">
                <div className="legend">
                  {scene.plots.map((item) => (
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
              <CalculationPanel
                playback={playback}
                length={timeline.length}
                step={guidedDemo && step ? { ...step, text: '' } : step}
                scalar={showResult && result.values.get(equation?.name ?? '')?.kind === 'scalar'}
                demonstration={Boolean(guidedDemo)}
                canReplayAll={!guidedDemo && workspace.equations.length > 1}
                replayAll={replayAll}
                toggleReplayAll={() => {
                  setReplayAll(!replayAll)
                  seek(0)
                }}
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
        </main>
      )}
      {tutorDialogue !== undefined && (
        <FloatingTutor
          {...tutor}
          dialogue={tutorDialogue}
          playbackPaused={Boolean(formulaHelp) || (Boolean(guidedDemo) && playback.paused)}
          speed={guidedDemo ? playback.speed : 1}
          savedPosition={data.tutorPosition}
          savePosition={(tutorPosition) => setData((current) => ({ ...current, tutorPosition }))}
          minimized={tutorMinimized}
          setMinimized={setTutorMinimized}
        />
      )}
      {formulaHelp && (
        <FormulaExplanation
          key={formulaHelp}
          id={formulaHelp}
          close={() => setFormulaHelp(undefined)}
          tutor={{
            muted: data.muted,
            volume: data.volume ?? tutorAudio.defaultVolume,
            onMute: () => setData((current) => ({ ...current, muted: !current.muted })),
            onVolume: (volume) => setData((current) => ({ ...current, volume })),
          }}
        />
      )}
      <footer>
        <span>No Curves</span>
        <span>Linear algebra. Straight to the point.</span>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
