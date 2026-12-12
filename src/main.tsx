import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { readDragPrecision } from './config/dragPrecision.ts'
import { calculationStepDuration } from './config/animation.ts'
import { tutorAudio } from './config/audio.ts'
import { usePlayback } from './usePlayback.ts'
import { prepareCalculation } from './calculationSteps.ts'
import { evaluate } from './evaluation.ts'
import { MathStudio } from './MathStudio.tsx'
import { useWorkspace } from './useWorkspace.ts'
import { FormulaExplanation } from './FormulaExplanation.tsx'
import { FormulaConfirmation } from './FormulaConfirmation.tsx'
import { SandboxWorkspaces } from './SandboxWorkspaces.tsx'
import { setTutorAudioVolume, unlockTutorAudio } from './tutorSound.ts'
import { useTutorAudio } from './useTutorAudio.ts'
import type { SandboxSaved as Saved } from './storage.ts'
import './style.css'

function App() {
  const {
    data,
    setData,
    saved,
    workspace,
    updateWorkspace,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
    createWorkspaceCategory,
    moveWorkspace,
  } = useWorkspace()
  const [selected, setSelected] = useState('')
  const [replayAll, setReplayAll] = useState(false)
  const [includeDependencies, setIncludeDependencies] = useState(false)
  const [formulaHelp, setFormulaHelp] = useState<string>()
  const [pendingFormula, setPendingFormula] = useState<string>()
  const darkTheme = data.theme === 'dark'
  const readingSize = data.readingSize ?? 'default'
  const dragPrecision = readDragPrecision(data.dragPrecision)

  useEffect(() => {
    document.documentElement.dataset.theme = darkTheme ? 'dark' : 'light'
    document.documentElement.dataset.readingSize = readingSize
  }, [darkTheme, readingSize])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [data.mode, workspace.id])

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
  const formulaOverlay = Boolean(formulaHelp || pendingFormula)
  const playback = usePlayback(
    calculation.timeline.length,
    null,
    (index) => calculationStepDuration(calculation.timeline[index]?.step),
    undefined,
    formulaOverlay,
  )

  function showWorkspaces() {
    setSelected('')
    setReplayAll(false)
    setIncludeDependencies(false)
    playback.reset()
    setData((current) => ({ ...current, mode: 'sandbox-picker' }))
  }

  const tutorVolume = data.volume ?? tutorAudio.defaultVolume
  const audioReady = useTutorAudio(data.muted || !formulaHelp, tutorVolume)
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
    minimized: data.tutorMinimized ?? false,
    setMinimized: (tutorMinimized: boolean) =>
      setData((current) => ({ ...current, tutorMinimized })),
  }

  return (
    <>
      <div hidden={Boolean(formulaHelp)}>
        <header className="topbar">
          <button
            type="button"
            className="brand"
            onClick={showWorkspaces}
            aria-label="Moncurves workspaces"
          >
            <span className="brand-mark" aria-hidden="true">
              ∠
            </span>
            <span>Moncurves</span>
          </button>
          <nav aria-label="Sandbox navigation">
            <button
              type="button"
              aria-pressed={data.mode === 'sandbox-picker'}
              onClick={showWorkspaces}
            >
              Workspaces
            </button>
          </nav>
          <div className="topbar-actions">
            <span className={'save-status ' + (saved ? '' : 'save-error')}>
              <i />
              {saved ? 'Saved locally' : 'Local storage unavailable'}
            </span>
            <div className="display-controls" role="group" aria-label="Display settings">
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
          </div>
        </header>
        {data.mode === 'sandbox-picker' ? (
          <SandboxWorkspaces
            workspaces={data.workspaces}
            categories={data.workspaceCategories ?? []}
            open={(sandbox) => setData((current) => ({ ...current, mode: 'sandbox', sandbox }))}
            create={(categoryId) => addWorkspace(undefined, undefined, categoryId)}
            createCategory={createWorkspaceCategory}
            rename={renameWorkspace}
            remove={deleteWorkspace}
            move={moveWorkspace}
          />
        ) : (
          <main className="studio-page">
            <div className="heading">
              <h1>
                <input
                  aria-label="Workspace name"
                  value={workspace.title}
                  onChange={(event) =>
                    updateWorkspace((current) => ({ ...current, title: event.target.value }))
                  }
                />
              </h1>
            </div>
            <MathStudio
              key={workspace.id}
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
              openFormula={setPendingFormula}
              dragPrecision={dragPrecision}
              setDragPrecision={(dragPrecision) =>
                setData((current) => ({ ...current, dragPrecision }))
              }
              instructional={playback.inspecting}
              suspended={formulaOverlay}
            />
          </main>
        )}
      </div>
      {formulaHelp && (
        <FormulaExplanation
          key={formulaHelp}
          id={formulaHelp}
          close={() => setFormulaHelp(undefined)}
          openFormula={setPendingFormula}
          tutor={tutor}
          tutorLayout={tutorLayout}
          dragPrecision={dragPrecision}
          suspended={Boolean(pendingFormula)}
        />
      )}
      {pendingFormula && (
        <FormulaConfirmation
          cancel={() => setPendingFormula(undefined)}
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
