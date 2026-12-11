import type { HomeworkProgress, Question } from './model.ts'
import type { HomeworkWork } from './workspace.ts'

export type HomeworkShelf = {
  questions: Question[]
  progress: HomeworkProgress
  challenges?: Record<string, true>
  work?: Record<string, HomeworkWork>
}

export const emptyHomework: HomeworkShelf = { questions: [], progress: {} }

export function recordHomeworkAttempt(
  shelf: HomeworkShelf,
  question: Question,
  correct: boolean,
  official: boolean,
): HomeworkShelf {
  if (official && question.difficulty === 'Deadly') {
    if (!correct || shelf.challenges?.[question.id]) return shelf
    return { ...shelf, challenges: { ...shelf.challenges, [question.id]: true } }
  }
  if (shelf.progress[question.id] === 'complete') return shelf
  return {
    ...shelf,
    progress: { ...shelf.progress, [question.id]: correct ? 'complete' : 'attempted' },
  }
}

export function sectionCompletion(bank: Question[], shelf?: HomeworkShelf) {
  const regular = bank.filter((question) => question.difficulty !== 'Deadly')
  const deadly = bank.find((question) => question.difficulty === 'Deadly')
  const count = regular.filter((question) => shelf?.progress[question.id] === 'complete').length
  const challenge = Boolean(deadly && shelf?.challenges?.[deadly.id])
  const started = challenge || regular.some((question) => shelf?.progress[question.id])
  const percent = regular.length ? Math.round((count / regular.length) * 100) : 0
  const state =
    percent === 100
      ? challenge
        ? 'Mastered'
        : 'Completed'
      : started
        ? 'In Progress'
        : 'Not Started'
  return {
    count,
    total: regular.length,
    percent,
    state,
    challenge,
    masteryAvailable: Boolean(deadly),
  }
}
