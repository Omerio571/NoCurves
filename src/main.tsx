import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { readDragPrecision } from './config/dragPrecision.ts'
import { calculationStepDuration, dialogueStepDuration } from './config/animation.ts'
import { tutorAudio } from './config/audio.ts'
import { usePlayback } from './usePlayback.ts'
import { prepareCalculation } from './calculationSteps.ts'
import { MathStudio } from './MathStudio.tsx'
import { lessonExampleObjects, stages } from './lessons.ts'
import type { LessonExample } from './lessons.ts'
import { evaluate } from './math.ts'
import { useWorkspace } from './useWorkspace.ts'
import { FloatingTutor } from './FloatingTutor.tsx'
import { exportModule, replaceModuleLibrary } from './moduleLibrary.ts'
import { VideoCard } from './VideoCard.tsx'
import { emptyHomework, recordHomeworkAttempt, sectionCompletion } from './homework/completion.ts'
import { vectorAdditionQuestions } from './homework/vectorAddition.ts'
import { FormulaExplanation } from './FormulaExplanation.tsx'
import { FormulaConfirmation } from './FormulaConfirmation.tsx'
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
import { VisualDemonstrations } from './VisualDemonstrations.tsx'
import { CustomModules } from './CustomModules.tsx'
import { SandboxWorkspaces } from './SandboxWorkspaces.tsx'
import { findEducationSection, getSectionQuestions } from './education.ts'
import { playTutorSyllable, setTutorAudioVolume, unlockTutorAudio } from './tutorSound.ts'
import { useTutorAudio } from './useTutorAudio.ts'
import { tutorReadingTime } from './tutorSpeech.ts'
import './style.css'
import './homework/homework.css'

function App() {
  const [showVisualDemonstrations, setShowVisualDemonstrations] = useState(false)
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
  const darkTheme = data.theme === 'dark'
  const readingSize = data.readingSize ?? 'default'
  useEffect(() => {
    document.documentElement.dataset.theme = darkTheme ? 'dark' : 'light'
  }, [darkTheme])
  useEffect(() => {
    document.documentElement.dataset.readingSize = readingSize
  }, [readingSize])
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
  const [pendingFormula, setPendingFormula] = useState<string>()
  const formulaOverlay = Boolean(formulaHelp || pendingFormula)
  const formulaReturn = useRef<{ focus: Element | null; x: number; y: number }>(undefined)
  const [hint, setHint] = useState(false)
  const [homeworkHint, setHomeworkHint] = useState<string>()
  const method = workspace.construction ?? 'components'
  const result = useMemo(
    () => evaluate(workspace.objects, workspace.equations),
    [workspace.objects, workspace.equations],
  )
  const {
    selectedEquation,
    stepsByEquation,
    related,
    timeline: independentTimeline,
  } = useMemo(
    () =>
      prepareCalculation(
        workspace.equations,
        result,
        selected,
        method,
        replayAll ? 'all' : includeDependencies ? 'dependencies' : 'equation',
      ),
    [workspace.equations, result, selected, method, replayAll, includeDependencies],
  )
  const guidedDemo = useMemo(
    () => (question && demoWorkspace ? makeDemonstration(question, method) : undefined),
    [question, Boolean(demoWorkspace), method],
  )
  const timeline = guidedDemo?.frames ?? independentTimeline
  const playback = usePlayback(
    timeline.length,
    example ? 0 : null,
    (index) => {
      const frame = guidedDemo?.frames[index]
      if (!frame) return calculationStepDuration(timeline[index]?.step)
      const text = frame.step.text || frame.step.formula
      const duration = frame.holdMs ?? dialogueStepDuration(text)
      const minimum =
        !data.muted && data.tutorVoice !== false
          ? Math.max(duration, tutorReadingTime(text))
          : duration
      return calculationStepDuration(frame.step, minimum)
    },
    work?.calculation?.playback,
    formulaOverlay,
  )
  const { seek, manual } = playback
  const frame = timeline[playback.index]
  const step = frame?.step
  const tutorVolume = data.volume ?? tutorAudio.defaultVolume
  const audioReady = useTutorAudio(data.muted, tutorVolume)
  const tutor = {
    muted: data.muted,
    volume: tutorVolume,
    audioReady,
    voiceEnabled: data.tutorVoice !== false,
    onVoiceToggle: () =>
      setData((current) => ({ ...current, tutorVoice: current.tutorVoice === false })),
    onMute: () => {
      setTutorAudioVolume(data.muted ? tutorVolume : 0)
      if (data.muted) void unlockTutorAudio()
      setData((current) => ({ ...current, muted: !current.muted }))
    },
    onVolume: (volume: number) => setData((current) => ({ ...current, volume })),
  }
  const tutorLayout = {
    savedPosition: data.tutorPosition,
    savedSize: data.tutorSize,
    saveSize: (
      tutorPosition: NonNullable<Saved['tutorPosition']>,
      tutorSize: NonNullable<Saved['tutorSize']>,
    ) => setData((current) => ({ ...current, tutorPosition, tutorSize })),
    savePosition: (tutorPosition: NonNullable<Saved['tutorPosition']>) =>
      setData((current) => ({ ...current, tutorPosition })),
    minimized: data.tutorMinimized ?? Boolean(question),
    setMinimized: (tutorMinimized: boolean) =>
      setData((current) => ({ ...current, tutorMinimized })),
  }
  const tutorDialogue = inLesson
    ? (example?.intro ?? lesson.dialogue[stage])
    : guidedDemo
      ? step
        ? step.text || step.formula || 'Follow the calculation.'
        : 'This question has no authored solution. Return to your workspace to continue exploring.'
      : question
        ? (homeworkHint ?? question.prompt)
        : undefined
  const tutorVisible = tutorDialogue !== undefined || Boolean(formulaHelp)
  useEffect(() => {
    if (!tutorVisible || data.tutorMinimized !== undefined) return
    setData((current) => ({
      ...current,
      tutorMinimized: current.tutorMinimized ?? Boolean(question),
    }))
  }, [tutorVisible, data.tutorMinimized, question, setData])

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
    setExampleIndex(0)
    setExampleEdit(undefined)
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
    if (!formulaHelp)
      formulaReturn.current = {
        focus: document.activeElement,
        x: window.scrollX,
        y: window.scrollY,
      }
    setPendingFormula(id)
  }
  function cancelFormula() {
    if (!formulaHelp) formulaReturn.current = undefined
    setPendingFormula(undefined)
  }
  function closeFormula() {
    const previous = formulaReturn.current
    formulaReturn.current = undefined
    setFormulaHelp(undefined)
    if (previous)
      requestAnimationFrame(() => {
        if (previous.focus instanceof HTMLElement) previous.focus.focus({ preventScroll: true })
        window.scrollTo(previous.x, previous.y)
      })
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

  if (showVisualDemonstrations)
    return <VisualDemonstrations close={() => setShowVisualDemonstrations(false)} />

  return (
    <>
      <div hidden={Boolean(formulaHelp)}>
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
            <span className={'save-status ' + (saved ? '' : 'save-error')}>
              <i />
              {saved ? 'Saved locally' : 'Local storage unavailable'}
            </span>
            <select
              className="reading-size"
              aria-label="Studio text size"
              title="Studio text size"
              value={readingSize}
              onChange={(event) => {
                const readingSize = event.target.value as Saved['readingSize']
                setData((current) => ({ ...current, readingSize }))
              }}
            >
              <option value="compact">Text 90%</option>
              <option value="default">Text 100%</option>
              <option value="large">Text 115%</option>
              <option value="extra-large">Text 130%</option>
            </select>
            <button
              type="button"
              className="theme-toggle"
              aria-label="Dark theme"
              aria-pressed={darkTheme}
              title={darkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() =>
                setData((current) => ({ ...current, theme: darkTheme ? 'light' : 'dark' }))
              }
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {darkTheme ? (
                  <path d="M20.5 14.4A8.7 8.7 0 0 1 9.6 3.5a8.8 8.8 0 1 0 10.9 10.9Z" />
                ) : (
                  <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
                  </>
                )}
              </svg>
            </button>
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
            addLessons={(id) =>
              navigate('custom-modules', { moduleId: id, lessonImportTarget: id })
            }
            openModule={(item) => navigate('module', { moduleId: item.id })}
            openLesson={openLesson}
            openHomework={openHomework}
            openSandbox={() => navigate('sandbox-picker')}
            openVisualDemonstrations={() => setShowVisualDemonstrations(true)}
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
                    [...result.calculations].map(([name, calculation]) => [
                      name,
                      calculation.value,
                    ]),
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
                update={(answer) =>
                  changeWork((item) => ({ ...item, answer, feedback: undefined }))
                }
                submit={submitHomework}
                guided={Boolean(guidedDemo)}
                showHint={(message) => {
                  setHomeworkHint(message)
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
            <MathStudio
              workspace={workspace}
              updateWorkspace={updateWorkspace}
              result={result}
              selectedEquation={selectedEquation}
              stepsByEquation={stepsByEquation}
              related={related}
              timeline={timeline}
              playback={playback}
              setSelected={setSelected}
              replayAll={replayAll}
              setReplayAll={setReplayAll}
              includeDependencies={includeDependencies}
              setIncludeDependencies={setIncludeDependencies}
              openFormula={openFormula}
              dragPrecision={readDragPrecision(data.dragPrecision)}
              setDragPrecision={(dragPrecision) =>
                setData((current) => ({ ...current, dragPrecision }))
              }
              givenIds={question ? new Set(question.givens.map(({ id }) => id)) : undefined}
              guidedDemo={Boolean(guidedDemo)}
              instructional={inLesson || Boolean(guidedDemo) || playback.inspecting}
              suspended={formulaOverlay}
            />
          </main>
        )}
        {tutorDialogue !== undefined && (
          <FloatingTutor
            {...tutor}
            dialogue={tutorDialogue}
            playbackPaused={formulaOverlay || (Boolean(guidedDemo) && playback.paused)}
            speed={guidedDemo ? playback.speed : 1}
            {...tutorLayout}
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
        <footer>
          <span>No Curves</span>
          <span>Linear algebra. Straight to the point.</span>
        </footer>
      </div>
      {formulaHelp && (
        <FormulaExplanation
          key={formulaHelp}
          id={formulaHelp}
          close={closeFormula}
          openFormula={openFormula}
          tutor={tutor}
          tutorLayout={tutorLayout}
          dragPrecision={readDragPrecision(data.dragPrecision)}
          suspended={Boolean(pendingFormula)}
        />
      )}
      {pendingFormula && (
        <FormulaConfirmation
          cancel={cancelFormula}
          confirm={() => {
            setFormulaHelp(pendingFormula)
            setPendingFormula(undefined)
          }}
        />
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
