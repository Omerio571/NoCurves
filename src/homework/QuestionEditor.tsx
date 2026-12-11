import { useState } from 'react'
import { AnswerInput } from './AnswerInput.tsx'
import { GivensEditor } from './GivensEditor.tsx'
import { answerFormats, answerShape, difficulties, questionTypes } from './model.ts'
import type { Cue, Question } from './model.ts'
import { isQuestion } from './transfer.ts'
import { grade } from './validation.ts'

export function QuestionEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Question
  onSave: (question: Question) => void
  onCancel: () => void
}) {
  const [question, update] = useState(initial)
  const [error, setError] = useState('')
  const choices = question.choices ?? [
    { text: '', explanation: '' },
    { text: '', explanation: '' },
  ]
  const answerChoices =
    question.type === 'True or false' ? ['True', 'False'] : choices.map((choice) => choice.text)
  function changeCue(index: number, next: Cue) {
    update({ ...question, steps: question.steps.map((cue, i) => (i === index ? next : cue)) })
  }
  function submit() {
    const clean = {
      ...question,
      prompt: question.prompt.trim(),
      module: question.module.trim(),
      section: question.section.trim(),
      expected:
        question.type === 'Written' && !question.orthogonalTo ? question.expected : undefined,
      orthogonalTo:
        question.type === 'Written' && question.format === 'Vector'
          ? question.orthogonalTo
          : undefined,
      choices: question.type === 'Multiple choice' ? choices : undefined,
      correct: question.type === 'Written' ? undefined : question.correct,
      steps: question.steps.filter((step) => step.text.trim() || step.equation),
    }
    if (!isQuestion(clean)) {
      setError(
        'Enter a question, module and section. Use unique object names and fill every expected answer or choice you add.',
      )
      return
    }
    const example = clean.expected?.cells
    const check = clean.format === 'Eigenvector' ? example?.map((row) => [row[0]]) : example
    if (check && grade(clean, check) !== 'correct') {
      setError(
        'Check the expected values. Use valid expressions, a nonzero eigenvector, or independent basis columns.',
      )
      return
    }
    onSave(clean)
  }
  return (
    <form
      className="homework-editor panel"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <div className="panel-header">
        <h2>Question editor</h2>
      </div>
      <div className="homework-editor-body">
        <label>
          Question{' '}
          <textarea
            required
            rows={3}
            value={question.prompt}
            onChange={(event) => update({ ...question, prompt: event.target.value })}
          />
        </label>
        <div className="homework-form-row">
          <label>
            Module{' '}
            <input
              required
              value={question.module}
              onChange={(event) => update({ ...question, module: event.target.value })}
            />
          </label>
          <label>
            Section{' '}
            <input
              required
              value={question.section}
              onChange={(event) => update({ ...question, section: event.target.value })}
            />
          </label>
          <label>
            Difficulty{' '}
            <select
              value={question.difficulty}
              onChange={(event) =>
                update({
                  ...question,
                  difficulty: difficulties.find((item) => item === event.target.value)!,
                })
              }
            >
              {difficulties.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Question type{' '}
            <select
              value={question.type}
              onChange={(event) =>
                update({
                  ...question,
                  type: questionTypes.find((item) => item === event.target.value)!,
                  correct: undefined,
                })
              }
            >
              {questionTypes.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>
        <GivensEditor question={question} update={update} />
        <details open className="homework-editor-section">
          <summary>Expected answer</summary>
          {question.type === 'Written' ? (
            <>
              <label>
                Answer format{' '}
                <select
                  value={question.format}
                  onChange={(event) =>
                    update({
                      ...question,
                      format: answerFormats.find((item) => item === event.target.value)!,
                      expected: undefined,
                    })
                  }
                >
                  {answerFormats.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              {question.format === 'Vector' && (
                <label>
                  Grade a nonzero perpendicular example against{' '}
                  <select
                    value={question.orthogonalTo ?? ''}
                    onChange={(event) =>
                      update({
                        ...question,
                        orthogonalTo: event.target.value || undefined,
                        expected: undefined,
                      })
                    }
                  >
                    <option value="">No vector constraint</option>
                    {question.givens
                      .filter((item) => item.kind === 'vector')
                      .map((item) => (
                        <option key={item.id}>{item.name}</option>
                      ))}
                  </select>
                </label>
              )}
              {!question.orthogonalTo && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={Boolean(question.expected)}
                    onChange={(event) =>
                      update({
                        ...question,
                        expected: event.target.checked
                          ? { cells: answerShape(question) }
                          : undefined,
                      })
                    }
                  />{' '}
                  Grade against an expected answer
                </label>
              )}
              {question.expected && (
                <>
                  <AnswerInput
                    format={question.format === 'Eigenvector' ? 'Basis' : question.format}
                    cells={question.expected.cells}
                    resize
                    label={
                      question.format === 'Eigenvector'
                        ? 'Expected eigenspace basis'
                        : 'Expected answer'
                    }
                    onChange={(cells) =>
                      update({ ...question, expected: { ...question.expected, cells } })
                    }
                  />
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={Boolean(question.expected.approximate)}
                      onChange={(event) =>
                        update({
                          ...question,
                          expected: {
                            cells: question.expected!.cells,
                            approximate: event.target.checked,
                          },
                        })
                      }
                    />{' '}
                    Allow approximate answers
                  </label>
                </>
              )}
            </>
          ) : (
            <>
              {question.type === 'Multiple choice' &&
                choices.map((choice, i) => (
                  <div className="homework-choice-edit" key={i}>
                    <label>
                      Choice {i + 1}{' '}
                      <input
                        required
                        value={choice.text}
                        onChange={(event) =>
                          update({
                            ...question,
                            choices: choices.map((item, j) =>
                              i === j ? { ...item, text: event.target.value } : item,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Explanation for choice {i + 1}{' '}
                      <input
                        value={choice.explanation}
                        onChange={(event) =>
                          update({
                            ...question,
                            choices: choices.map((item, j) =>
                              i === j ? { ...item, explanation: event.target.value } : item,
                            ),
                          })
                        }
                      />
                    </label>
                    {choices.length > 2 && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          update({
                            ...question,
                            choices: choices.filter((_, j) => i !== j),
                            correct:
                              question.correct === i
                                ? undefined
                                : question.correct !== undefined && question.correct > i
                                  ? question.correct - 1
                                  : question.correct,
                          })
                        }
                      >
                        Remove choice {i + 1}
                      </button>
                    )}
                  </div>
                ))}
              {question.type === 'Multiple choice' && (
                <button
                  className="secondary"
                  type="button"
                  onClick={() =>
                    update({ ...question, choices: [...choices, { text: '', explanation: '' }] })
                  }
                >
                  + Choice
                </button>
              )}
              <label>
                Correct selection{' '}
                <select
                  value={question.correct ?? ''}
                  onChange={(event) =>
                    update({
                      ...question,
                      correct: event.target.value === '' ? undefined : Number(event.target.value),
                    })
                  }
                >
                  <option value="">Unknown</option>
                  {answerChoices.map((choice, i) => (
                    <option key={i} value={i}>
                      {choice || 'Choice ' + (i + 1)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </details>
        <details open className="homework-editor-section">
          <summary>Hint and demonstration</summary>
          <label>
            Hint{' '}
            <textarea
              rows={2}
              value={question.hint}
              onChange={(event) => update({ ...question, hint: event.target.value })}
            />
          </label>
          {question.steps.map((step, i) => (
            <div className="homework-step-edit" key={i}>
              <label>
                Step {i + 1} explanation{' '}
                <textarea
                  rows={2}
                  value={step.text}
                  onChange={(event) => changeCue(i, { ...step, text: event.target.value })}
                />
              </label>
              <div className="homework-form-row">
                <label>
                  Math notation{' '}
                  <input
                    value={step.formula ?? ''}
                    onChange={(event) => changeCue(i, { ...step, formula: event.target.value })}
                  />
                </label>
                <label>
                  Show calculation{' '}
                  <select
                    value={step.equation ?? ''}
                    onChange={(event) =>
                      changeCue(i, { ...step, equation: event.target.value || undefined })
                    }
                  >
                    <option value="">Explanation only</option>
                    {question.equations.map((item, j) => (
                      <option key={j}>{item.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <fieldset className="cue-highlight">
                <legend>Highlight given values</legend>
                {question.givens.map((given) => (
                  <label key={given.id} className="check-label">
                    <input
                      type="checkbox"
                      checked={Boolean(step.highlight?.includes(given.name))}
                      onChange={(event) =>
                        changeCue(i, {
                          ...step,
                          highlight: event.target.checked
                            ? [...(step.highlight ?? []), given.name]
                            : step.highlight?.filter((name) => name !== given.name),
                        })
                      }
                    />{' '}
                    {given.name}
                  </label>
                ))}
              </fieldset>
              <div className="homework-actions">
                {i > 0 && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      const steps = [...question.steps]
                      ;[steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]
                      update({ ...question, steps })
                    }}
                  >
                    Move step up
                  </button>
                )}
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    update({ ...question, steps: question.steps.filter((_, j) => i !== j) })
                  }
                >
                  Remove step
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="secondary"
            onClick={() => update({ ...question, steps: [...question.steps, { text: '' }] })}
          >
            + Demonstration step
          </button>
        </details>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="homework-actions">
          <button className="primary">Save question</button>
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </form>
  )
}
