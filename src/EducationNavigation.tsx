import type { ReactNode } from 'react'
import { moduleHomeworkProgress } from './education.ts'
import type { EducationModule } from './education.ts'
import { sectionCompletion } from './homework/completion.ts'
import type { HomeworkShelf } from './homework/completion.ts'
import type { Lesson } from './lessons.ts'
import { useState } from 'react'
import { VideoCard } from './VideoCard.tsx'
import './education.css'

type Props = {
  page: 'menu' | 'modules' | 'module'
  module?: EducationModule
  modules: EducationModule[]
  lessons: Lesson[]
  remove: (id: string) => void
  download: (id: string) => void
  shelf?: HomeworkShelf
  completedLessons: string[]
  openModules: () => void
  openCustomModules: (id?: string) => void
  addLessons: (id: string) => void
  openModule: (module: EducationModule) => void
  openLesson: (lessonId: string) => void
  openHomework: (lessonId?: string) => void
  openSandbox: () => void
  openVisualDemonstrations: () => void
}

function HomeworkProgress({
  progress,
}: {
  progress?: { state: string; percent: number; count: number; total: number }
}) {
  return progress ? (
    <span className={'section-completion ' + progress.state.toLowerCase()}>
      Homework {progress.percent}% · {progress.count}/{progress.total}
      {progress.state === 'Mastered'
        ? ' · Mastered'
        : progress.state === 'Completed'
          ? ' · Completed'
          : ''}
    </span>
  ) : (
    <span>Homework · No official set yet</span>
  )
}

function DestinationTile({
  title,
  icon,
  tone,
  open,
  children,
}: {
  title: string
  icon: string
  tone: 'lime' | 'forest'
  open: () => void
  children: ReactNode
}) {
  return (
    <button className={'destination-tile ' + tone} onClick={open} aria-label={title}>
      <span className="destination-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="destination-title">
        {title} <span aria-hidden="true">↗</span>
      </span>
      <span className="destination-description">{children}</span>
    </button>
  )
}

export function EducationNavigation({
  page,
  module,
  modules,
  lessons,
  remove,
  download,
  shelf,
  completedLessons,
  openModules,
  openCustomModules,
  addLessons,
  openModule,
  openLesson,
  openHomework,
  openSandbox,
  openVisualDemonstrations,
}: Props) {
  const [deleting, setDeleting] = useState<string>()
  if (page === 'menu')
    return (
      <main className="education-page">
        <h1>
          No Curves<span>.</span>
        </h1>
        <p>
          Build equations, move their inputs on the graph, and follow the calculation step by step.
        </p>
        <div className="destination-grid">
          <DestinationTile title="Modules" icon="▦" tone="lime" open={openModules}>
            Lessons and homework
          </DestinationTile>
          <DestinationTile title="Full Sandbox" icon="∠" tone="forest" open={openSandbox}>
            Build equations and explore freely
          </DestinationTile>
        </div>
        <p>
          <button className="secondary" onClick={openVisualDemonstrations}>
            Visual Demonstrations
          </button>
        </p>
      </main>
    )
  if (page === 'module' && module)
    return (
      <main className="education-page">
        <button className="secondary" onClick={openModules}>
          Back to Modules
        </button>
        <h1>
          {module.title}
          <span>.</span>
        </h1>
        <p>{module.description}</p>
        {module.video && <VideoCard video={module.video} label="Module overview video" />}
        <div className="module-lessons-heading">
          <h2>Lessons in {module.title}</h2>
          <button className="primary" onClick={() => addLessons(module.id)}>
            Add lessons
          </button>
        </div>
        <div className="education-grid">
          {module.sections.map((section) => {
            const lesson = lessons.find((item) => item.id === section.lesson)
            return (
              <section
                className="panel education-card module-section"
                key={section.lesson}
                aria-label={section.bankSection}
              >
                <span className="module-card-icon" aria-hidden="true">
                  ▤
                </span>
                <h2>{section.bankSection}</h2>
                {lesson && <p>{lesson.summary}</p>}
                <div className="education-progress">
                  {lesson && (
                    <span>
                      Lesson · {completedLessons.includes(lesson.id) ? 'Completed' : 'Incomplete'}
                    </span>
                  )}
                  <HomeworkProgress
                    progress={
                      section.bank.length ? sectionCompletion(section.bank, shelf) : undefined
                    }
                  />
                </div>
                <div className="homework-actions">
                  {lesson && (
                    <button className="primary" onClick={() => openLesson(lesson.id)}>
                      Lesson
                    </button>
                  )}
                  <button className="secondary" onClick={() => openHomework(section.lesson)}>
                    Homework
                  </button>
                </div>
              </section>
            )
          })}
        </div>
      </main>
    )
  return (
    <main className="education-page">
      <h1>
        Modules<span>.</span>
      </h1>
      <button className="primary" onClick={() => openCustomModules()}>
        Custom Modules
      </button>
      <div className="education-grid">
        {modules.map((item, index) => (
          <article className="panel education-card" key={item.id}>
            <div className="module-card-icon" aria-hidden="true">
              {item.symbol}
            </div>
            <p className="section-label">Module {index + 1}</p>
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <div className="education-progress">
              <span>
                Lessons ·{' '}
                {
                  item.sections.filter((section) => completedLessons.includes(section.lesson))
                    .length
                }
                /{item.sections.filter((section) => !section.homeworkOnly).length} complete
              </span>
              <HomeworkProgress progress={moduleHomeworkProgress(item, shelf)} />
            </div>
            <button className="primary" onClick={() => openModule(item)}>
              Open {item.title}
            </button>
            <div className="education-progress">
              <button
                className="secondary"
                aria-label={'Export ' + item.title}
                onClick={() => download(item.id)}
              >
                Export
              </button>
              {item.imported && (
                <button
                  className="secondary"
                  aria-label={'Edit ' + item.title}
                  onClick={() => openCustomModules(item.id)}
                >
                  Edit
                </button>
              )}
              {item.imported && (
                <button
                  className="secondary workspace-delete"
                  aria-label={'Delete ' + item.title}
                  onClick={() => setDeleting(item.id)}
                >
                  Delete
                </button>
              )}
            </div>
            {deleting === item.id && (
              <div
                className="education-progress"
                role="group"
                aria-label={'Confirm delete ' + item.title}
              >
                <p>Delete this module and its lesson and homework progress?</p>
                <button
                  className="secondary workspace-delete"
                  onClick={() => {
                    remove(item.id)
                    setDeleting(undefined)
                  }}
                >
                  Confirm delete
                </button>
                <button className="secondary" onClick={() => setDeleting(undefined)}>
                  Cancel
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </main>
  )
}
