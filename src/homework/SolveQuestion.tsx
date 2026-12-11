import { useState } from 'react'
import type { Value } from '../mathObjects.ts'
import { AnswerInput } from './AnswerInput.tsx'
import { answerShape } from './model.ts'
import type { Question } from './model.ts'
import type { AnswerDraft, HomeworkSubmission, HomeworkWork } from './workspace.ts'

export function SolveQuestion({
  question,
  draft,
  feedback,
  results,
  update,
  submit,
  demonstrate,
  showHint,
}: {
  question: Question
  draft?: AnswerDraft
  feedback?: HomeworkWork['feedback']
  results: Map<string, Value>
  update: (draft: AnswerDraft) => void
  submit: (answer: HomeworkSubmission) => void
  demonstrate: () => void
  showHint: (message: string) => void
}) {
  const [hint, setHint] = useState(0)
  const cells = draft?.cells ?? answerShape(question)
  const choice = draft?.choice ?? -1
  const source = draft?.result ?? ''
  const selected = results.get(source)
  const hints = question.progressiveHints ?? (question.hint ? [question.hint] : [])
  const options =
    question.type === 'True or false'
      ? ['True', 'False']
      : (question.choices?.map((item) => item.text) ?? [])
  const graded =
    question.type === 'Written'
      ? Boolean(question.expected || question.orthogonalTo)
      : question.correct !== undefined
  const messages = {
    correct: 'Correct.',
    incorrect: 'That answer is incorrect. You can try again.',
    invalid: 'Check that you entered a valid final answer.',
    ungraded: 'This question has no expected answer. You can keep investigating here.',
  }
  return (
    <form
      className="homework-solve"
      onSubmit={(event) => {
        event.preventDefault()
        if (!graded) return
        if (question.type !== 'Written') submit(choice)
        else if (!source) submit(cells)
        else if (selected) submit({ name: source, value: selected })
      }}
    >
      {question.type === 'Written' ? (
        <>
          {(results.size > 0 || source) && (
            <label className="homework-answer-source">
              Final answer source{' '}
              <select
                value={source}
                onChange={(event) => update({ ...draft, result: event.target.value })}
              >
                <option value="">Enter an answer manually</option>
                {source && !selected && <option value={source}>{source} (unavailable)</option>}
                {[...results.keys()].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          {!source && (
            <AnswerInput
              format={question.format}
              cells={cells}
              resize={!question.expected}
              onChange={(next) => update({ ...draft, cells: next })}
            />
          )}
        </>
      ) : (
        <fieldset className="solve-choices">
          <legend className="sr-only">Answer choices</legend>
          {options.map((option, i) => (
            <label key={i}>
              <input
                type="radio"
                name="homework-answer"
                checked={i === choice}
                onChange={() => update({ ...draft, choice: i })}
              />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="homework-actions">
        {graded && (
          <button
            className="primary"
            disabled={question.type === 'Written' && Boolean(source) && !selected}
          >
            Check answer
          </button>
        )}
        <button type="button" className="secondary" onClick={demonstrate}>
          Demonstrate
        </button>
        {hint < hints.length && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setHint(hint + 1)
              showHint(hints.slice(0, hint + 1).join(' '))
            }}
          >
            {hint ? 'Next hint' : 'Hint'}
          </button>
        )}
      </div>
      {!graded && <p>{messages.ungraded}</p>}
      {feedback && (
        <p
          role="status"
          className={feedback === 'invalid' || feedback === 'incorrect' ? 'error' : undefined}
        >
          {messages[feedback]}
        </p>
      )}
    </form>
  )
}
