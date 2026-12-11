import type { TutorPosition, TutorSize } from './tutorPosition.ts'
import type { Equation, ObjectEntry } from './math.ts'
import { lessons } from './lessons.ts'
import type { Lesson } from './lessons.ts'
import { lessonCatalog } from './education.ts'
import type { ModuleContent } from './moduleContent.ts'
import type { GraphSettings } from './Graph.tsx'
import type { ConstructionMethod } from './vectorConstruction.ts'
import type { HomeworkShelf } from './homework/completion.ts'
import { migrateDifficulty } from './homework/difficulty.ts'
import { readDragPrecision } from './config/dragPrecision.ts'
import type { DragPrecision } from './config/dragPrecision.ts'

export type WorkspaceCategory = { id: string; name: string }

export type Workspace = {
  categoryId?: string
  id: string
  title: string
  objects: ObjectEntry[]
  equations: Equation[]
  graph?: GraphSettings
  construction?: ConstructionMethod
}
type LessonState = { workspace: Workspace; stage: number; complete: boolean }
export type Saved = {
  mode:
    | 'menu'
    | 'modules'
    | 'custom-modules'
    | 'module'
    | 'lesson'
    | 'sandbox-picker'
    | 'sandbox'
    | 'homework'
  moduleId?: string
  lessonImportTarget?: string
  modules?: ModuleContent[]
  homeworkSection?: string
  lesson: number
  sandbox?: string
  workspaces: Workspace[]
  workspaceCategories?: WorkspaceCategory[]
  lessons: LessonState[]
  muted: boolean
  tutorVoice?: boolean
  volume?: number
  tutorPosition?: TutorPosition
  tutorSize?: TutorSize
  tutorMinimized?: boolean
  dragPrecision?: DragPrecision
  theme?: 'light' | 'dark'
  readingSize?: 'compact' | 'default' | 'large' | 'extra-large'
  homework?: HomeworkShelf
  homeworkQuestion?: string
}

export const newWorkspace = (title: string): Workspace => ({
  id: crypto.randomUUID(),
  title,
  objects: [],
  equations: [],
})
export const lessonWorkspace = (lesson: Lesson): Workspace => ({
  id: lesson.id,
  title: lesson.title,
  objects: lesson.objects,
  equations: lesson.equations,
})
export function removeSandboxWorkspace(data: Saved, id: string): Saved {
  return withValidSandbox({ ...data, workspaces: data.workspaces.filter((item) => item.id !== id) })
}

function withValidSandbox(data: Saved): Saved {
  if (data.workspaces.some((item) => item.id === data.sandbox)) return data
  const sandbox = data.workspaces[0]?.id
  return {
    ...data,
    sandbox,
    mode: !sandbox && data.mode === 'sandbox' ? 'sandbox-picker' : data.mode,
  }
}

export function load(): Saved {
  try {
    const raw = localStorage.getItem('no-curves-v1')
    if (raw) {
      const data = JSON.parse(raw) as Saved
      if (Array.isArray(data.workspaces)) {
        const activeLesson = data.lessons[data.lesson]?.workspace.id
        const catalog = lessonCatalog(data.modules)
        return withValidSandbox({
          ...data,
          dragPrecision: readDragPrecision(data.dragPrecision),
          homework: data.homework && {
            ...data.homework,
            questions: data.homework.questions.map((question) => ({
              ...question,
              difficulty: migrateDifficulty(question.difficulty) as typeof question.difficulty,
            })),
          },
          lesson: Math.max(
            0,
            catalog.findIndex((lesson) => lesson.id === activeLesson),
          ),
          lessons: catalog.map(
            (lesson) =>
              data.lessons.find((item) => item.workspace.id === lesson.id) ?? {
                workspace: lessonWorkspace(lesson),
                stage: 0,
                complete: false,
              },
          ),
        })
      }
    }
  } catch {
    /* A clean workspace is available if browser storage is unavailable. */
  }
  const sandbox = newWorkspace('My workspace')
  return {
    mode: 'menu',
    lesson: 1,
    sandbox: sandbox.id,
    workspaces: [sandbox],
    lessons: lessons.map((lesson) => ({
      workspace: lessonWorkspace(lesson),
      stage: 0,
      complete: false,
    })),
    muted: false,
  }
}
export function save(data: Saved) {
  try {
    localStorage.setItem('no-curves-v1', JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
