import type { TutorPosition } from './tutorPosition.ts'
import type { Equation, ObjectEntry } from './math.ts'
import { lessons } from './lessons.ts'
import type { GraphSettings } from './Graph.tsx'
import type { ConstructionMethod } from './vectorConstruction.ts'
import type { HomeworkShelf } from './homework/completion.ts'
import { migrateDifficulty } from './homework/difficulty.ts'
import { readDragPrecision } from './config/dragPrecision.ts'
import type { DragPrecision } from './config/dragPrecision.ts'

export type Workspace = {
  id: string
  title: string
  objects: ObjectEntry[]
  equations: Equation[]
  graph?: GraphSettings
  construction?: ConstructionMethod
}
type LessonState = { workspace: Workspace; stage: number; complete: boolean }
export type Saved = {
  mode: 'lesson' | 'sandbox' | 'homework'
  lesson: number
  sandbox: string
  workspaces: Workspace[]
  lessons: LessonState[]
  muted: boolean
  volume?: number
  tutorPosition?: TutorPosition
  dragPrecision?: DragPrecision
  homework?: HomeworkShelf
  homeworkQuestion?: string
}

export const newWorkspace = (title: string): Workspace => ({
  id: crypto.randomUUID(),
  title,
  objects: [],
  equations: [],
})
export const lessonWorkspace = (index: number): Workspace => ({
  id: lessons[index].id,
  title: lessons[index].title,
  objects: lessons[index].objects,
  equations: lessons[index].equations,
})
export function load(): Saved {
  try {
    const raw = localStorage.getItem('no-curves-v1')
    if (raw) {
      const data = JSON.parse(raw) as Saved
      if (data.workspaces.some((workspace) => workspace.id === data.sandbox)) {
        const activeLesson = data.lessons[data.lesson]?.workspace.id
        return {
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
            lessons.findIndex((lesson) => lesson.id === activeLesson),
          ),
          lessons: lessons.map(
            (lesson, index) =>
              data.lessons.find((item) => item.workspace.id === lesson.id) ?? {
                workspace: lessonWorkspace(index),
                stage: 0,
                complete: false,
              },
          ),
        }
      }
    }
  } catch {
    /* A clean workspace is available if browser storage is unavailable. */
  }
  const sandbox = newWorkspace('My workspace')
  return {
    mode: 'lesson',
    lesson: 1,
    sandbox: sandbox.id,
    workspaces: [sandbox],
    lessons: lessons.map((_, i) => ({ workspace: lessonWorkspace(i), stage: 0, complete: false })),
    muted: true,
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
