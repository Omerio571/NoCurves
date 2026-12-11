import { useRef, useState } from 'react'
import { vectorAdditionQuestions } from './vectorAddition.ts'
import { difficulties, questionTypes, blankQuestion } from './model.ts'
import type { Question } from './model.ts'
import { importQuestion, exportQuestion } from './transfer.ts'
import { QuestionEditor } from './QuestionEditor.tsx'
import { sectionCompletion } from './completion.ts'
import type { HomeworkShelf as Shelf } from './completion.ts'
const empty: Shelf = { questions: [], progress: {} }

export function Homework({
  shelf = empty,
  save,
  openQuestion,
}: {
  shelf?: Shelf
  save: (shelf: Shelf) => void
  openQuestion: (question: Question) => void
}) {
  const [selected, setSelected] = useState(vectorAdditionQuestions[0].id)
  const [filters, setFilters] = useState({
    module: '',
    section: '',
    type: '',
    difficulty: '',
    status: '',
  })
  const [draft, setDraft] = useState<Question>()
  const [removing, setRemoving] = useState(false)
  const [notice, setNotice] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const questions = [...vectorAdditionQuestions, ...shelf.questions].sort(
    (a, b) => difficulties.indexOf(a.difficulty) - difficulties.indexOf(b.difficulty),
  )
  const mastery = sectionCompletion(vectorAdditionQuestions, shelf)
  const modules = [...new Set(questions.map((item) => item.module))]
  const sections = [
    ...new Set(
      questions
        .filter((item) => !filters.module || item.module === filters.module)
        .map((item) => item.section),
    ),
  ]
  const statuses = ['Not started', 'In progress', 'Complete']
  const status = (id: string) =>
    shelf.progress[id] === 'complete' || shelf.challenges?.[id]
      ? statuses[2]
      : shelf.progress[id] === 'attempted'
        ? statuses[1]
        : statuses[0]
  const visible = questions.filter(
    (item) =>
      (!filters.module || item.module === filters.module) &&
      (!filters.section || item.section === filters.section) &&
      (!filters.type || item.type === filters.type) &&
      (!filters.difficulty || item.difficulty === filters.difficulty) &&
      (!filters.status || status(item.id) === filters.status),
  )
  const question = questions.find((item) => item.id === selected) ?? visible[0]
  const custom = shelf.questions.some((item) => item.id === question?.id)
  const filterOptions = [
    ['module', 'Module', modules],
    ['section', 'Section', sections],
    ['type', 'Question type', questionTypes],
    ['difficulty', 'Difficulty', difficulties],
    ['status', 'Completion', statuses],
  ] as const
  function show(item: Question) {
    setSelected(item.id)
    setRemoving(false)
  }
  function keep(item: Question) {
    const updated = shelf.questions.some((saved) => saved.id === item.id)
    const progress = { ...shelf.progress }
    if (updated) delete progress[item.id]
    save({
      ...shelf,
      progress,
      questions: updated
        ? shelf.questions.map((saved) => (saved.id === item.id ? item : saved))
        : [...shelf.questions, item],
    })
    setDraft(undefined)
    setFilters({ module: '', section: '', type: '', difficulty: '', status: '' })
    setNotice(updated ? 'Question updated.' : 'Question saved.')
    show(item)
  }
  function remove(item: Question) {
    const progress = { ...shelf.progress }
    delete progress[item.id]
    const work = { ...shelf.work }
    delete work[item.id]
    save({
      ...shelf,
      questions: shelf.questions.filter((saved) => saved.id !== item.id),
      progress,
      work,
    })
    setRemoving(false)
    setNotice('Question deleted.')
  }
  function download(item: Question) {
    const url = URL.createObjectURL(new Blob([exportQuestion(item)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'no-curves-question.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <main className="homework">
      <section className="heading">
        <div>
          <h1>
            Homework<span>.</span>
          </h1>
          <p>Practice by section, or build a question of your own.</p>
          <p role="status" className={'section-completion ' + mastery.state.toLowerCase()}>
            {mastery.state} · {mastery.percent}% ({mastery.count}/{mastery.total} regular)
            {mastery.challenge ? ' · Deadly solved' : ''}
          </p>
        </div>
        <div className="homework-actions">
          <button
            className="secondary"
            onClick={() => {
              setNotice('')
              setDraft(blankQuestion())
            }}
          >
            + New question
          </button>
          <button className="secondary" onClick={() => fileInput.current?.click()}>
            Import question
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            aria-label="Import question file"
            hidden
            onChange={async (event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (!file) return
              try {
                if (file.size > 1_000_000) throw Error('This question file is too large.')
                setDraft(importQuestion(await file.text()))
                setNotice('Review the imported question before saving.')
              } catch (error) {
                setNotice(
                  error instanceof SyntaxError
                    ? 'This file is not a readable question file.'
                    : (error as Error).message,
                )
              }
            }}
          />
        </div>
      </section>
      {notice && (
        <p role="status" className="homework-notice">
          {notice}
        </p>
      )}
      {draft ? (
        <QuestionEditor
          key={draft.id}
          initial={draft}
          onSave={keep}
          onCancel={() => {
            setDraft(undefined)
            setNotice('')
          }}
        />
      ) : (
        <div className="homework-layout">
          <section className="panel question-browser" aria-label="Browse questions">
            <div className="panel-header">
              <h2>Question bank</h2>
              <span>{visible.length}</span>
            </div>
            <div className="question-filters">
              {filterOptions.map(([key, label, options]) => (
                <label key={key}>
                  {label}
                  <select
                    value={filters[key]}
                    onChange={(event) => {
                      setFilters({
                        ...filters,
                        [key]: event.target.value,
                        ...(key === 'module' ? { section: '' } : {}),
                      })
                      setSelected('')
                      setRemoving(false)
                    }}
                  >
                    <option value="">All</option>
                    {options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <ul className="question-list">
              {visible.map((item) => (
                <li
                  key={item.id}
                  className={item.difficulty === 'Deadly' ? 'deadly-question' : undefined}
                >
                  <button
                    aria-current={question?.id === item.id ? 'true' : undefined}
                    onClick={() => show(item)}
                  >
                    <span>
                      {item.difficulty === 'Deadly' && '♨ Optional Deadly challenge · '}
                      {item.prompt}
                    </span>
                    <small>
                      {item.difficulty} · {item.type} · {status(item.id)}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
            {!visible.length && (
              <p className="homework-notice">No questions match these filters.</p>
            )}
          </section>
          {question && (
            <article className="panel homework-question" key={question.id}>
              <div className="panel-header">
                <h2>{question.section}</h2>
                <span>{status(question.id)}</span>
              </div>
              <div className="homework-question-body">
                <p className="section-label">
                  {question.difficulty} · {question.type}
                </p>
                <h3>{question.prompt}</h3>
                <button className="primary" onClick={() => openQuestion(question)}>
                  Open Homework Sandbox
                </button>
                <div className="homework-actions question-management">
                  {custom && (
                    <button className="secondary" onClick={() => setDraft(question)}>
                      Edit question
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() => setDraft({ ...question, id: crypto.randomUUID() })}
                  >
                    Duplicate question
                  </button>
                  <button className="secondary" onClick={() => download(question)}>
                    Export question
                  </button>
                  {custom && (
                    <button className="secondary" onClick={() => setRemoving(true)}>
                      Delete question
                    </button>
                  )}
                </div>
                {removing && (
                  <div className="homework-actions">
                    <span>Delete this question and its progress?</span>
                    <button className="secondary" onClick={() => remove(question)}>
                      Confirm delete
                    </button>
                    <button className="secondary" onClick={() => setRemoving(false)}>
                      Cancel delete
                    </button>
                  </div>
                )}
              </div>
            </article>
          )}
        </div>
      )}
    </main>
  )
}
