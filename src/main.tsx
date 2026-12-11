import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Graph } from './Graph.tsx'
import { constructionMethods } from './vectorConstruction.ts'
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
import { equationSequence, equationSteps } from './calculationSteps.ts'
import { lessonExampleObjects, stages } from './lessons.ts'
import type { LessonExample } from './lessons.ts'
import { evaluate, operations } from './math.ts'
import type { Equation, Operation } from './math.ts'
import { useWorkspace } from './useWorkspace.ts'
import { FloatingTutor } from './FloatingTutor.tsx'
import { EquationCard, ObjectCard } from './WorkspacePanel.tsx'
import { exportModule, replaceModuleLibrary } from './moduleLibrary.ts'
import { VideoCard } from './VideoCard.tsx'
import { ReorderList } from './ReorderList.tsx'
import { reorderItems } from './workspaceEditing.ts'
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
import type { Saved, Workspace } from './storage.ts'
import { EducationNavigation } from './EducationNavigation.tsx'
import { CustomModules } from './CustomModules.tsx'
import { SandboxWorkspaces } from './SandboxWorkspaces.tsx'
import { findEducationSection, getSectionQuestions } from './education.ts'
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
    lessons,
    modules,
    lessonState,
    inLesson,
    workspace: baseWorkspace,
    updateWorkspace: updateBaseWorkspace,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
    createWorkspaceCategory,
    moveWorkspace,
  } = useWorkspace()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [data.mode])
  const shelf = data.homework ?? emptyHomework
  const legacyHomework =
    vectorAdditionQuestions.some((item) => item.id === data.homeworkQuestion) ||
    !data.homeworkQuestion
      ? 'vectors'
      : 'custom'
  const homeworkScope = findEducationSection(data.homeworkSection ?? legacyHomework, modules)
  const homeworkBank = homeworkScope?.section.bank ?? []
  const questionList = (
    homeworkScope
      ? getSectionQuestions(homeworkScope.module, homeworkScope.section, shelf.questions)
      : [...shelf.questions]
  ).sort((a, b) => difficulties.indexOf(a.difficulty) - difficulties.indexOf(b.difficulty))
  const question =
    data.mode === 'homework'
      ? questionList.find((item) => item.id === data.homeworkQuestion)
      : undefined
  const page =
    data.mode === 'menu' || data.mode === 'modules' || data.mode === 'module'
      ? data.mode
      : undefined
  const currentModule =
    data.mode === 'homework'
      ? homeworkScope?.module
      : inLesson
        ? findEducationSection(lesson.id, modules)?.module
        : modules.find((item) => item.id === data.moduleId)
  const lessonImportModule = modules.find((item) => item.id === data.lessonImportTarget)
  const lessonImportTarget = lessonImportModule && {
    id: lessonImportModule.id,
    title: lessonImportModule.title,
    description: lessonImportModule.description,
    symbol: lessonImportModule.symbol,
    video: lessonImportModule.video,
  }
  const questionIndex = question ? questionList.indexOf(question) : -1
  const work = question ? shelf.work?.[question.id] : undefined
  const stage = lessonState.stage
  const [exampleIndex, setExampleIndex] = useState(0)
  const [exampleEdit, setExampleEdit] = useState<Workspace>()
  const example: LessonExample | undefined =
    inLesson && stage === 1 ? lesson.examples[exampleIndex] : undefined
  const exampleWorkspace = useMemo<Workspace | undefined>(
    () =>
      example && {
        id: lesson.id + '-example-' + exampleIndex,
        title: example.title,
        objects: lessonExampleObjects(lesson.objects, example),
        equations: lesson.equations,
        construction: example.construction,
        graph: baseWorkspace.graph,
      },
    [baseWorkspace.graph, example, exampleIndex, lesson],
  )
  const activeExample =
    exampleWorkspace && exampleEdit?.id === exampleWorkspace.id ? exampleEdit : exampleWorkspace
  const [demoWorkspace, setDemoWorkspace] = useState<Workspace>()
  const [beforeDemo, setBeforeDemo] = useState<HomeworkWork['calculation']>()
  const [selected, setSelected] = useState(work?.calculation?.selected ?? '')
  const [replayAll, setReplayAll] = useState(work?.calculation?.replayAll ?? false)
  const [includeDependencies, setIncludeDependencies] = useState(
    work?.calculation?.includeDependencies ?? false,
  )
  const initialWork = useMemo(() => question && initialQuestionWorkspace(question), [question])
  const workspace =
    demoWorkspace ?? activeExample ?? work?.workspace ?? initialWork ?? baseWorkspace
  function changeWork(change: (work: HomeworkWork) => HomeworkWork) {
    if (!question) return
    setData((current) => ({
      ...current,
      homework: updateHomeworkWork(current.homework ?? emptyHomework, question, change),
    }))
  }
  function updateWorkspace(change: (workspace: Workspace) => Workspace) {
    if (demoWorkspace) setDemoWorkspace((current) => current && change(current))
    else if (activeExample)
      setExampleEdit((current) =>
        change(current?.id === activeExample.id ? current : activeExample),
      )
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
  const stepsByEquation = useMemo(
    () =>
      new Map(
        workspace.equations.map((item) => {
          const calculation = result.calculations.get(item.name)
          return [item.name, calculation ? equationSteps(item, calculation, method) : []]
        }),
      ),
    [workspace.equations, result.calculations, method],
  )
  const related = equationSequence(
    workspace.equations,
    result.dependencies,
    selectedEquation,
    'dependencies',
  )
  const sequence = replayAll
    ? equationSequence(workspace.equations, result.dependencies, selectedEquation, 'all')
    : includeDependencies
      ? related
      : selectedEquation
        ? [selectedEquation]
        : []
  const independentTimeline = sequence.flatMap((item) =>
    (stepsByEquation.get(item.name) ?? []).map((step, localIndex) => ({
      equation: item,
      step,
      localIndex,
      construction: undefined,
    })),
  )
  const guidedDemo = useMemo(
    () => (question && demoWorkspace ? makeDemonstration(question, method) : undefined),
    [question, Boolean(demoWorkspace), method],
  )
  const timeline = guidedDemo?.frames ?? independentTimeline
  const playback = usePlayback(
    timeline.length,
    example ? 0 : null,
    guidedDemo
      ? (index) =>
          guidedDemo.frames[index]?.holdMs ??
          dialogueStepDuration(guidedDemo.frames[index]?.step.text)
      : undefined,
    work?.calculation?.playback,
  )
  const { seek, manual } = playback
  const frame = timeline[playback.index]
  const equation = guidedDemo ? frame?.equation : (frame?.equation ?? selectedEquation)
  const step = frame?.step
  const calculationStep = useMemo(
    () => (guidedDemo && step ? { ...step, text: '' } : step),
    [guidedDemo, step],
  )
  const guidedBreakdowns = guidedDemo?.frames.reduce((groups, entry, index) => {
    const name = entry.equation?.name
    if (name) {
      const group = groups.get(name) ?? []
      group.push({ step: entry.step, index })
      groups.set(name, group)
    }
    return groups
  }, new Map<string, { step: import('./mathObjects.ts').Step; index: number }[]>())
  const frameMethod = frame?.construction ?? method
  const showResult = step?.stage === 'result'
  const instructional = inLesson || Boolean(guidedDemo) || playback.inspecting
  const scene = useMemo(
    () =>
      makeGraphScene(workspace.objects, result.values, equation, step, frameMethod, instructional),
    [workspace.objects, result.values, equation, step, frameMethod, instructional],
  )
  const tutor = {
    muted: data.muted,
    volume: data.volume ?? tutorAudio.defaultVolume,
    onMute: () => setData((current) => ({ ...current, muted: !current.muted })),
    onVolume: (volume: number) => setData((current) => ({ ...current, volume })),
  }
  const tutorDialogue = inLesson
    ? (example?.intro ?? lesson.dialogue[stage])
    : guidedDemo
      ? step
        ? step.text || step.formula || 'Follow the calculation.'
        : 'This question has no authored solution. Return to your workspace to continue exploring.'
      : question
        ? homeworkHint
        : data.mode === 'sandbox' && sandboxTutor
          ? 'Start with an object or a formula from the toolbox. Choose an equation to step through its calculation.'
          : undefined

  const calculation = () => ({
    selected,
    replayAll,
    includeDependencies,
    playback: playback.bookmark(),
  })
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
        Boolean(stored.includeDependencies) === includeDependencies &&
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
          calculation: { selected, replayAll, includeDependencies, playback: bookmark },
        })),
      }
    })
  }, [
    question,
    demoWorkspace,
    selected,
    replayAll,
    includeDependencies,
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
    setIncludeDependencies(saved?.includeDependencies ?? false)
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
            homeworkBank.includes(question),
          )
        : workWithAnswer
    setData((current) => ({ ...current, homework: next }))
    if (
      !tutor.muted &&
      sectionCompletion(homeworkBank, shelf).state !== 'Mastered' &&
      sectionCompletion(homeworkBank, next).state === 'Mastered'
    ) {
      void unlockTutorAudio().then((ready) => {
        if (ready) {
          setTutorAudioVolume(tutor.volume)
          playTutorSyllable(4)
        }
      })
    }
  }
  function navigate(
    mode: Saved['mode'],
    changes: Partial<
      Pick<
        Saved,
        | 'moduleId'
        | 'lessonImportTarget'
        | 'lesson'
        | 'homeworkSection'
        | 'homeworkQuestion'
        | 'sandbox'
      >
    > = {},
  ) {
    setHomeworkHint(undefined)
    setSandboxTutor(false)
    setExampleIndex(0)
    setExampleEdit(undefined)
    if (mode === 'lesson') setTutorMinimized(false)
    if (question) {
      const snapshot = beforeDemo ?? calculation()
      changeWork((item) => ({ ...item, calculation: snapshot }))
      setDemoWorkspace(undefined)
      setBeforeDemo(undefined)
    }
    restoreWork()
    setAnswers([])
    setFeedback('')
    setHint(false)
    setData((current) => ({ ...current, ...changes, mode }))
  }
  function downloadModule(id: string) {
    const url = URL.createObjectURL(
      new Blob([exportModule(id, data.modules)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = id + '.module.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function openLesson(lessonId: string) {
    const index = lessons.findIndex((item) => item.id === lessonId)
    if (index < 0) return
    navigate('lesson', { lesson: index })
    if (data.lessons[index].stage === 1) seek(0)
  }
  function openHomework(lessonId?: string) {
    navigate('homework', { homeworkSection: lessonId ?? 'custom', homeworkQuestion: undefined })
  }
  function backToModule() {
    if (currentModule) navigate('module', { moduleId: currentModule.id })
    else navigate('modules')
  }
  const backLabel = currentModule ? 'Back to ' + currentModule.title : 'Back to Modules'
  function moduleBackButton() {
    return (
      <button className="secondary" onClick={backToModule}>
        {backLabel}
      </button>
    )
  }
  function openFormula(id: string) {
    if (playback.playing) playback.togglePlay()
    setFormulaHelp(id)
  }

  function resetPlayback() {
    setSelected('')
    playback.reset()
    setReplayAll(false)
    setIncludeDependencies(false)
  }
  function setStage(next: number) {
    if (next === 1 && stage !== 1) {
      setExampleIndex(0)
      setExampleEdit(undefined)
      resetPlayback()
    }
    setFeedback('')
    setHint(false)
    setData((current) => ({
      ...current,
      lessons: current.lessons.map((item, i) =>
        i === current.lesson ? { ...item, stage: next } : item,
      ),
    }))
    seek(next === 1 ? 0 : next === 2 && !manual ? null : playback.index)
    if (next === 1) {
      setReplayAll(false)
      setIncludeDependencies(false)
    }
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
    setIncludeDependencies(false)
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
        <a
          className="brand"
          href="./"
          onClick={(event) => {
            event.preventDefault()
            navigate('menu')
          }}
        >
          <span className="brand-mark">∠</span>
          <span>
            no<span className="brand-space"> </span>curves<span className="brand-dot">.</span>
          </span>
        </a>
        <nav aria-label="Application mode">
          <button aria-pressed={data.mode === 'menu'} onClick={() => navigate('menu')}>
            Main Menu
          </button>
          <button
            aria-pressed={
              Boolean(page && page !== 'menu') ||
              inLesson ||
              data.mode === 'homework' ||
              data.mode === 'custom-modules'
            }
            onClick={() => navigate('modules')}
          >
            Modules
          </button>
          <button
            aria-pressed={data.mode === 'sandbox' || data.mode === 'sandbox-picker'}
            onClick={() => navigate('sandbox-picker')}
          >
            Full Sandbox
          </button>
        </nav>
        <div className="topbar-actions">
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
        </div>
      </header>
      {page ? (
        <EducationNavigation
          page={page}
          module={currentModule}
          modules={modules}
          lessons={lessons}
          remove={(id) =>
            setData((current) =>
              replaceModuleLibrary(
                current,
                (current.modules ?? []).filter((item) => item.id !== id),
              ),
            )
          }
          download={downloadModule}
          shelf={shelf}
          completedLessons={data.lessons
            .filter((item) => item.complete)
            .map((item) => item.workspace.id)}
          openModules={() => navigate('modules')}
          openCustomModules={(id) =>
            navigate('custom-modules', { moduleId: id, lessonImportTarget: undefined })
          }
          addLessons={(id) => navigate('custom-modules', { moduleId: id, lessonImportTarget: id })}
          openModule={(item) => navigate('module', { moduleId: item.id })}
          openLesson={openLesson}
          openHomework={openHomework}
          openSandbox={() => navigate('sandbox-picker')}
        />
      ) : data.mode === 'custom-modules' ? (
        <CustomModules
          key={data.moduleId ?? 'new'}
          installed={data.modules ?? []}
          editing={data.modules?.find((item) => item.id === data.moduleId)}
          target={lessonImportTarget}
          customIds={shelf.questions.map((item) => item.id)}
          install={(next) => setData((current) => replaceModuleLibrary(current, next))}
          back={() =>
            lessonImportTarget
              ? navigate('module', {
                  moduleId: lessonImportTarget.id,
                  lessonImportTarget: undefined,
                })
              : navigate('modules')
          }
          openQuestions={() => openHomework()}
        />
      ) : data.mode === 'sandbox-picker' ? (
        <SandboxWorkspaces
          workspaces={data.workspaces}
          open={(sandbox) => navigate('sandbox', { sandbox })}
          create={(categoryId) => addWorkspace(undefined, undefined, categoryId)}
          categories={data.workspaceCategories ?? []}
          createCategory={createWorkspaceCategory}
          move={moveWorkspace}
          rename={renameWorkspace}
          remove={deleteWorkspace}
        />
      ) : data.mode === 'homework' && !question ? (
        <Homework
          key={data.homeworkSection ?? legacyHomework}
          shelf={data.homework}
          questions={questionList}
          official={homeworkBank}
          scope={
            homeworkScope && {
              module: homeworkScope.module.title,
              section: homeworkScope.section.bankSection,
            }
          }
          back={moduleBackButton()}
          save={(homework) => setData((current) => ({ ...current, homework }))}
          openQuestion={moveToQuestion}
        />
      ) : (
        <main className={question ? 'studio-page homework-studio' : 'studio-page'}>
          {(inLesson || question) && <div className="education-back">{moduleBackButton()}</div>}
          {question ? (
            <QuestionPanel
              key={question.id}
              question={question}
              index={questionIndex}
              total={questionList.length}
              progress={homeworkBank.length ? sectionCompletion(homeworkBank, shelf) : undefined}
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
                    <span className="mode-tag">LESSON {lesson.number}</span>
                  ) : (
                    <button className="secondary" onClick={() => navigate('sandbox-picker')}>
                      Back to workspaces
                    </button>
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
            <nav className="lesson-resources" aria-label="Lesson resources">
              {[...(lesson.video ? [lesson.video] : []), ...(lesson.videos ?? [])].map(
                (video, index) => (
                  <VideoCard video={video} label="Lesson video" key={video.url + index} />
                ),
              )}
              {findEducationSection(lesson.id, modules)?.section.bank.length ? (
                <button className="secondary" onClick={() => openHomework(lesson.id)}>
                  Go to homework
                </button>
              ) : null}
            </nav>
          )}
          {example && (
            <div className="lesson-resources" aria-label="Worked examples">
              <label>
                Worked example{' '}
                <select
                  value={exampleIndex}
                  onChange={(event) => {
                    setExampleIndex(Number(event.target.value))
                    setExampleEdit(undefined)
                    resetPlayback()
                    seek(0)
                  }}
                >
                  {lesson.examples.map((item, i) => (
                    <option value={i} key={item.title}>
                      {item.title} · Difficulty {item.difficulty}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {inLesson && stage === 3 && (
            <section className="lesson-actions" aria-label="Lesson practice">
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
                        given={question?.givens.some((item) => item.id === object.id)}
                        cueHighlighted={guidedDemo?.frames[playback.index]?.highlight?.includes(
                          object.name,
                        )}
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
                        const inTimeline = independentTimeline.findIndex(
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
                          frame.construction ?? method,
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
              <CalculationPanel
                equationName={equation?.name}
                playback={playback}
                length={timeline.length}
                step={calculationStep}
                scalar={showResult && result.values.get(equation?.name ?? '')?.kind === 'scalar'}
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
          savedSize={data.tutorSize}
          saveSize={(tutorPosition, tutorSize) =>
            setData((current) => ({ ...current, tutorPosition, tutorSize }))
          }
          savePosition={(tutorPosition) => setData((current) => ({ ...current, tutorPosition }))}
          minimized={tutorMinimized}
          setMinimized={setTutorMinimized}
        >
          {inLesson && (
            <div className="tutor-lesson-actions">
              {stage > 0 && (
                <button className="secondary" onClick={() => setStage(stage - 1)}>
                  Previous
                </button>
              )}
              {stage < stages.length - 1 && (
                <button className="primary" onClick={() => setStage(stage + 1)}>
                  Continue to {stages[stage + 1]} <span aria-hidden="true">→</span>
                </button>
              )}
            </div>
          )}
        </FloatingTutor>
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
