import { useState } from 'react'
import { SolveQuestion } from './SolveQuestion.tsx'
import type { Question } from './model.ts'
import type { HomeworkWork, AnswerDraft, HomeworkSubmission } from './workspace.ts'
import type { Value } from '../mathObjects.ts'
import type { sectionCompletion } from './completion.ts'

function givenNotation(item: Question['givens'][number]) {
  if (item.kind === 'scalar') return item.cells[0][0]
  if (item.kind === 'vector') return '(' + item.cells.flat().join(', ') + ')'
  return '[' + item.cells.map((row) => row.join(', ')).join(' | ') + ']'
}

export function QuestionPanel({
  question,
  index,
  total,
  progress,
  work,
  results,
  overview,
  previous,
  next,
  reset,
  demonstrate,
  returnToWork,
  update,
  submit,
  guided,
  showHint,
}: {
  question: Question
  index: number
  total: number
  progress?: ReturnType<typeof sectionCompletion>
  work?: HomeworkWork
  results: Map<string, Value>
  overview: () => void
  previous: () => void
  next: () => void
  reset: () => void
  demonstrate: () => void
  returnToWork: () => void
  update: (draft: AnswerDraft) => void
  submit: (submission: HomeworkSubmission) => void
  guided: boolean
  showHint: (message: string) => void
}) {
  const [confirmReset, setConfirmReset] = useState(false)
  return (
    <section className="panel homework-work-panel" aria-label="Homework question">
      <div className="panel-header">
        <h2>
          {question.section} · Question {index + 1} of {total}
        </h2>
        {progress && (
          <span className={'section-completion ' + progress.state.toLowerCase()}>
            {progress.state} · {progress.percent}% ·{' '}
            {progress.challenge ? 'Deadly solved' : 'Deadly optional'}
          </span>
        )}
      </div>
      <div className="homework-question-body">
        <nav className="homework-actions" aria-label="Question navigation">
          <button className="secondary" onClick={overview}>
            Question overview
          </button>
          <button className="secondary" onClick={previous} disabled={index === 0}>
            Previous question
          </button>
          <button className="secondary" onClick={next} disabled={index === total - 1}>
            Next question
          </button>
          {!guided && (
            <button className="secondary" onClick={() => setConfirmReset(true)}>
              Reset Question
            </button>
          )}
        </nav>
        {confirmReset && !guided && (
          <div className="homework-actions" role="group" aria-label="Confirm question reset">
            <span>Restore the givens and clear your objects and equations?</span>
            <button
              className="secondary"
              onClick={() => {
                reset()
                setConfirmReset(false)
              }}
            >
              Restore givens
            </button>
            <button className="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        )}
        <p className="section-label">
          {question.type} · {question.difficulty}
        </p>
        <h3>{question.prompt}</h3>
        {question.givens.length > 0 && (
          <div className="homework-givens" aria-label="Original givens">
            <strong>Given</strong>{' '}
            {question.givens.map((item) => (
              <span className="formula" key={item.id}>
                {item.name} = {givenNotation(item)}
              </span>
            ))}
          </div>
        )}
        {guided ? (
          <button className="primary" onClick={returnToWork}>
            Return to My Work
          </button>
        ) : (
          <SolveQuestion
            question={question}
            draft={work?.answer}
            feedback={work?.feedback}
            results={results}
            update={update}
            submit={submit}
            demonstrate={demonstrate}
            showHint={showHint}
          />
        )}
      </div>
    </section>
  )
}
