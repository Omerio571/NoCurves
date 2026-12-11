import { useEffect, useRef, useState } from 'react'
import { formulaExample } from './formulaExplanations.ts'
import { evaluate } from './evaluation.ts'
import { SolutionDemo } from './homework/SolutionDemo.tsx'
import type { TutorSettings } from './homework/SolutionDemo.tsx'
import { ReadValue } from './WorkspacePanel.tsx'

export function FormulaExplanation({
  id,
  tutor,
  close,
}: {
  id: string
  tutor: TutorSettings
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [watch, setWatch] = useState(false)
  const entry = formulaExample(id)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  if (!entry) return null
  const { formula, note, example } = entry
  const result = evaluate(example.givens, example.equations).values.get('r')
  return (
    <dialog
      ref={dialog}
      className="formula-explanation panel"
      onCancel={close}
      aria-labelledby="formula-explanation-title"
    >
      <div className="panel-header">
        <h2 id="formula-explanation-title">{formula.title}</h2>
        <button className="secondary" onClick={close}>
          Close explanation
        </button>
      </div>
      <div className="homework-question-body">
        <p className="formula">{formula.notation}</p>
        <p>{formula.description}</p>
        <p>{note.symbols}</p>
        <p>{note.reason}</p>
        <div className="demo-givens" aria-label="Worked example">
          {example.givens.map((given) => (
            <div className="demo-given" key={given.id}>
              {given.name} = {given.cells.map((row) => '[' + row.join(', ') + ']').join(' ')}
            </div>
          ))}
          {result && (
            <div className="demo-given">
              Result{' '}
              <ReadValue
                cells={result.cells}
                exact={result.exact}
                scalar={result.kind === 'scalar'}
              />
            </div>
          )}
        </div>
        {!watch && (
          <p>
            <button className="primary" onClick={() => setWatch(true)}>
              Watch demonstration
            </button>
          </p>
        )}
        {watch && <SolutionDemo question={example} tutor={tutor} />}
      </div>
    </dialog>
  )
}
