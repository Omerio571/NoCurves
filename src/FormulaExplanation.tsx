import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import { formulaExample } from './formulaExplanations.ts'
import { evaluate } from './evaluation.ts'
import { FloatingTutor } from './FloatingTutor.tsx'
import { MathStudio } from './MathStudio.tsx'
import { prepareCalculation } from './calculationSteps.ts'
import { calculationStepDuration, dialogueStepDuration } from './config/animation.ts'
import { usePlayback } from './usePlayback.ts'
import { tutorReadingTime } from './tutorSpeech.ts'
import type { DragPrecision } from './config/dragPrecision.ts'

type TutorControls = Pick<
  ComponentProps<typeof FloatingTutor>,
  'muted' | 'volume' | 'onMute' | 'onVolume' | 'audioReady' | 'voiceEnabled' | 'onVoiceToggle'
>
type TutorLayout = Pick<
  ComponentProps<typeof FloatingTutor>,
  'savedPosition' | 'savedSize' | 'savePosition' | 'saveSize' | 'minimized' | 'setMinimized'
>

export function FormulaExplanation({
  id,
  close,
  openFormula,
  tutor,
  tutorLayout,
  dragPrecision,
  suspended,
}: {
  id: string
  close: () => void
  openFormula: (id: string) => void
  tutor: TutorControls
  tutorLayout: TutorLayout
  dragPrecision: DragPrecision
  suspended: boolean
}) {
  const entry = formulaExample(id)
  if (!entry)
    return (
      <main className="studio-page">
        <button className="secondary" onClick={close}>
          Return to My Work
        </button>
        <p>There is no worked example for this operation.</p>
      </main>
    )
  return (
    <FormulaStudio
      entry={entry}
      close={close}
      openFormula={openFormula}
      tutor={tutor}
      tutorLayout={tutorLayout}
      initialPrecision={dragPrecision}
      suspended={suspended}
    />
  )
}

function FormulaStudio({
  entry,
  close,
  openFormula,
  tutor,
  tutorLayout,
  initialPrecision,
  suspended,
}: {
  entry: NonNullable<ReturnType<typeof formulaExample>>
  close: () => void
  openFormula: (id: string) => void
  tutor: TutorControls
  tutorLayout: TutorLayout
  initialPrecision: DragPrecision
  suspended: boolean
}) {
  const [workspace, updateWorkspace] = useState(entry.workspace)
  const [selected, setSelected] = useState('r')
  const [replayAll, setReplayAll] = useState(false)
  const [includeDependencies, setIncludeDependencies] = useState(false)
  const [dragPrecision, setDragPrecision] = useState(initialPrecision)
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    title.current?.focus({ preventScroll: true })
  }, [])

  const result = useMemo(
    () => evaluate(workspace.objects, workspace.equations),
    [workspace.objects, workspace.equations],
  )
  const calculation = useMemo(
    () =>
      prepareCalculation(
        workspace.equations,
        result,
        selected,
        workspace.construction ?? 'components',
        replayAll ? 'all' : includeDependencies ? 'dependencies' : 'equation',
      ),
    [workspace.equations, result, selected, workspace.construction, replayAll, includeDependencies],
  )
  const playback = usePlayback(
    calculation.timeline.length,
    0,
    (index) => {
      const text = index === 0 ? entry.note.reason : calculation.timeline[index]?.step.text
      const minimum =
        !tutor.muted && tutor.voiceEnabled
          ? Math.max(tutorReadingTime(text), dialogueStepDuration(text))
          : dialogueStepDuration(text)
      return calculationStepDuration(calculation.timeline[index]?.step, minimum)
    },
    undefined,
    suspended,
  )
  const step = calculation.timeline[playback.index]?.step

  return (
    <main
      className="studio-page formula-studio"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close()
      }}
    >
      <nav
        className="formula-studio-actions formula-studio-nav"
        aria-label="Formula explanation navigation"
      >
        <button className="secondary" onClick={close}>
          Return to My Work
        </button>
        <button
          className="secondary"
          onClick={() => {
            updateWorkspace(entry.workspace)
            setSelected('r')
            setReplayAll(false)
            setIncludeDependencies(false)
            playback.reset()
            playback.seek(0)
          }}
        >
          Reset worked example
        </button>
      </nav>
      <h1 ref={title} tabIndex={-1}>
        {entry.title}
      </h1>
      <p className="formula">{entry.notation}</p>
      <p>{entry.description}</p>
      <p>{entry.note.symbols}</p>
      <MathStudio
        workspace={workspace}
        updateWorkspace={updateWorkspace}
        result={result}
        {...calculation}
        playback={playback}
        setSelected={setSelected}
        replayAll={replayAll}
        setReplayAll={setReplayAll}
        includeDependencies={includeDependencies}
        setIncludeDependencies={setIncludeDependencies}
        openFormula={openFormula}
        dragPrecision={dragPrecision}
        setDragPrecision={setDragPrecision}
        instructional
        suspended={suspended}
      />
      <FloatingTutor
        {...tutor}
        dialogue={playback.index === 0 ? entry.note.reason : (step?.text ?? entry.note.reason)}
        playbackPaused={playback.paused || suspended}
        speed={playback.speed}
        {...tutorLayout}
      />
    </main>
  )
}
