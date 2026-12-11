import { useState } from 'react'
import { GivensEditor } from './homework/GivensEditor.tsx'
import { QuestionEditor } from './homework/QuestionEditor.tsx'
import { blankQuestion } from './homework/model.ts'
import type { Question } from './homework/model.ts'
import { stages } from './lessons.ts'
import type { Lesson, LessonVideo } from './lessons.ts'
import type { ModuleContent, ModuleSectionContent, ModuleTarget } from './moduleContent.ts'
import { countModuleQuestions, moduleQuestionLimit } from './moduleContent.ts'
import { checkModuleBatch } from './moduleLibrary.ts'
import { inspectModuleFile } from './moduleValidation.ts'

const newSection = (): ModuleSectionContent => ({ id: 'section-' + crypto.randomUUID(), title: '' })
const newLesson = (section: ModuleSectionContent, number: number): Lesson => ({
  id: section.id,
  number: String(number).padStart(2, '0'),
  title: section.title,
  summary: '',
  retry: 'Review the example and try again.',
  objects: [],
  equations: [],
  dialogue: stages.map(() => ''),
  examples: [],
  question: '',
  hint: '',
  answer: [''],
})

const blankVideo = (): LessonVideo => ({ title: '', publisher: '', duration: '', url: '' })
const videoFields = [
  ['title', 'Video title'],
  ['publisher', 'Publisher'],
  ['duration', 'Runtime (m:ss)'],
  ['url', 'Public HTTPS video URL'],
] as const

function VideoFields({
  video,
  update,
  remove,
}: {
  video: LessonVideo
  update: (next: LessonVideo) => void
  remove: () => void
}) {
  return (
    <div className="homework-form-row">
      {videoFields.map(([key, label]) => (
        <label key={key}>
          {label}
          <input
            value={video[key]}
            onChange={(event) => update({ ...video, [key]: event.target.value })}
          />
        </label>
      ))}
      <button type="button" className="secondary" onClick={remove}>
        Remove video
      </button>
    </div>
  )
}

function LessonFields({ lesson, update }: { lesson: Lesson; update: (next: Lesson) => void }) {
  const videos = [...(lesson.video ? [lesson.video] : []), ...(lesson.videos ?? [])]
  const changeVideos = (next: LessonVideo[]) =>
    update({ ...lesson, video: undefined, videos: next })
  const workspace: Question = {
    id: lesson.id,
    module: '',
    section: '',
    prompt: '',
    difficulty: 'Easy',
    type: 'Written',
    format: 'Number or expression',
    hint: '',
    steps: [],
    givens: lesson.objects,
    equations: lesson.equations,
  }
  return (
    <div className="homework-editor-body">
      <label>
        Lesson title
        <input
          value={lesson.title}
          onChange={(event) => update({ ...lesson, title: event.target.value })}
        />
      </label>
      <label>
        Lesson summary
        <textarea
          rows={2}
          value={lesson.summary}
          onChange={(event) => update({ ...lesson, summary: event.target.value })}
        />
      </label>
      {stages.map((name, index) => (
        <label key={name}>
          {name} dialogue
          <textarea
            rows={2}
            value={lesson.dialogue[index]}
            onChange={(event) =>
              update({
                ...lesson,
                dialogue: lesson.dialogue.map((line, i) =>
                  i === index ? event.target.value : line,
                ),
              })
            }
          />
        </label>
      ))}
      <GivensEditor
        question={workspace}
        update={(next) => update({ ...lesson, objects: next.givens, equations: next.equations })}
      />
      <details className="homework-editor-section">
        <summary>Lesson videos ({videos.length})</summary>
        {videos.map((video, index) => (
          <VideoFields
            key={index}
            video={video}
            update={(next) => changeVideos(videos.map((item, i) => (i === index ? next : item)))}
            remove={() => changeVideos(videos.filter((_, i) => i !== index))}
          />
        ))}
        <button
          className="secondary"
          disabled={videos.length >= 10}
          onClick={() => changeVideos([...videos, blankVideo()])}
        >
          Attach lesson video
        </button>
      </details>
      <label>
        Practice question
        <textarea
          rows={2}
          value={lesson.question}
          onChange={(event) => update({ ...lesson, question: event.target.value })}
        />
      </label>
      <label>
        Practice answer (separate vector components with commas)
        <input
          value={lesson.answer.join(',')}
          onChange={(event) => update({ ...lesson, answer: event.target.value.split(',') })}
        />
      </label>
      <label>
        Practice hint
        <input
          value={lesson.hint}
          onChange={(event) => update({ ...lesson, hint: event.target.value })}
        />
      </label>
    </div>
  )
}

export function ModuleBuilder({
  initial,
  target,
  installed,
  customIds,
  save,
}: {
  initial?: ModuleContent
  target?: ModuleTarget
  installed: ModuleContent[]
  customIds: string[]
  save: (modules: ModuleContent[]) => void
}) {
  const [draft, setDraft] = useState<ModuleContent>(() => {
    if (target)
      return {
        version: 1,
        ...target,
        sections: [newSection()],
      }
    return (
      initial ?? {
        version: 1,
        id: 'module-' + crypto.randomUUID(),
        title: '',
        description: '',
        symbol: '∠',
        sections: [newSection()],
      }
    )
  })
  const [editing, setEditing] = useState<{ sectionId: string; question: Question }>()
  const [errors, setErrors] = useState<string[]>([])
  function updateSection(
    id: string,
    change: (section: ModuleSectionContent) => ModuleSectionContent,
  ) {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => (section.id === id ? change(section) : section)),
    }))
  }
  function publish() {
    const cleaned = {
      ...draft,
      title: draft.title.trim(),
      description: draft.description.trim(),
      sections: draft.sections.map((section) => ({
        ...section,
        title: section.title.trim(),
        lesson: section.lesson && {
          ...section.lesson,
          answer: section.lesson.answer.map((value) => value.trim()),
        },
      })),
    }
    const reports = inspectModuleFile(JSON.stringify(cleaned))
    const next = checkModuleBatch(reports, installed, customIds, target)
    const failures = reports.flatMap((report) => report.errors)
    setErrors(failures)
    if (!failures.length) {
      save(
        initial && !target && !draft.video
          ? next.map((item) => (item.id === initial.id ? { ...item, video: undefined } : item))
          : next,
      )
    }
  }
  if (editing)
    return (
      <QuestionEditor
        key={editing.question.id}
        initial={{
          ...editing.question,
          module: draft.title.trim() || 'Custom module',
          section:
            draft.sections.find((item) => item.id === editing.sectionId)?.title.trim() || 'Section',
        }}
        onCancel={() => setEditing(undefined)}
        onSave={(question) => {
          updateSection(editing.sectionId, (section) => {
            const previous = section.homework ?? []
            const homework = previous.some((item) => item.id === question.id)
              ? previous.map((item) => (item.id === question.id ? question : item))
              : [...previous, question]
            return { ...section, homework }
          })
          setEditing(undefined)
        }}
      />
    )
  return (
    <section className="panel homework-editor module-builder" aria-label="Module builder">
      <div className="panel-header">
        <h2>{target ? 'Build lessons' : initial ? 'Edit module' : 'Build a module'}</h2>
        <span>
          {countModuleQuestions(draft.sections)} / {moduleQuestionLimit} questions
        </span>
      </div>
      <div className="homework-editor-body">
        {!target && (
          <>
            <div className="homework-form-row">
              <label>
                Module title
                <input
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                />
              </label>
              <label>
                Module symbol
                <input
                  maxLength={12}
                  value={draft.symbol}
                  onChange={(event) => setDraft({ ...draft, symbol: event.target.value })}
                />
              </label>
            </div>
            <label>
              Module description
              <textarea
                rows={2}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </label>
            {draft.video ? (
              <VideoFields
                video={draft.video}
                update={(video) => setDraft({ ...draft, video })}
                remove={() => setDraft({ ...draft, video: undefined })}
              />
            ) : (
              <button
                className="secondary"
                onClick={() => setDraft({ ...draft, video: blankVideo() })}
              >
                Attach module overview video
              </button>
            )}
          </>
        )}
        {draft.sections.map((section, index) => (
          <details className="homework-editor-section" key={section.id} open>
            <summary>{section.title || 'Section ' + (index + 1)}</summary>
            <div className="homework-editor-body">
              <label>
                Section title
                <input
                  value={section.title}
                  onChange={(event) => {
                    const title = event.target.value
                    updateSection(section.id, (current) => ({ ...current, title }))
                  }}
                />
              </label>
              {section.lesson ? (
                <LessonFields
                  lesson={section.lesson}
                  update={(lesson) =>
                    updateSection(section.id, (current) => ({ ...current, lesson }))
                  }
                />
              ) : (
                <button
                  className="secondary"
                  onClick={() =>
                    updateSection(section.id, (current) => ({
                      ...current,
                      lesson: newLesson(current, index + 1),
                    }))
                  }
                >
                  Add lesson
                </button>
              )}
              <div className="homework-actions">
                <button
                  className="secondary"
                  onClick={() => {
                    const question = blankQuestion()
                    setEditing({
                      sectionId: section.id,
                      question: { ...question, id: 'question-' + question.id },
                    })
                  }}
                >
                  Add homework question
                </button>
                {(section.homework ?? []).map((question) => (
                  <button
                    className="secondary"
                    key={question.id}
                    onClick={() => setEditing({ sectionId: section.id, question })}
                  >
                    {question.prompt}
                  </button>
                ))}
              </div>
            </div>
          </details>
        ))}
        {errors.length > 0 && (
          <ul className="module-import-errors" role="alert">
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        )}
        <div className="homework-actions">
          <button
            className="secondary"
            onClick={() =>
              setDraft((current) => ({ ...current, sections: [...current.sections, newSection()] }))
            }
          >
            {target ? 'Add another lesson section' : 'Add section'}
          </button>
          <button className="primary" onClick={publish}>
            {target ? 'Save lessons' : 'Save module'}
          </button>
        </div>
      </div>
    </section>
  )
}
