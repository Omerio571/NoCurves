import type { Workspace } from '../storage.ts'
import type { PlaybackBookmark } from '../usePlayback.ts'
import type { AnswerGrid, Question } from './model.ts'
import type { HomeworkShelf } from './completion.ts'
import type { Value } from '../mathObjects.ts'
import { scalarNotation } from '../scalarExpressions.ts'

export type AnswerDraft = { cells?: AnswerGrid; choice?: number; result?: string }
export type HomeworkSubmission = AnswerGrid | number | { name: string; value: Value }
export type HomeworkWork = {
  workspace: Workspace
  answer?: AnswerDraft
  submission?: AnswerGrid | number | { name: string; cells: AnswerGrid }
  feedback?: 'correct' | 'incorrect' | 'invalid' | 'ungraded'
  calculation?: {
    selected: string
    replayAll: boolean
    includeDependencies?: boolean
    playback: PlaybackBookmark
  }
}

export function initialQuestionWorkspace(question: Question, demonstration = false): Workspace {
  return {
    id: (demonstration ? 'homework-demo:' : 'homework:') + question.id,
    title: question.section,
    objects: question.givens.map((object) => ({
      ...object,
      cells: object.cells.map((row) => [...row]),
    })),
    equations: demonstration ? question.equations.map((equation) => ({ ...equation })) : [],
  }
}

export function updateHomeworkWork(
  shelf: HomeworkShelf,
  question: Question,
  change: (work: HomeworkWork) => HomeworkWork,
): HomeworkShelf {
  const previous = shelf.work?.[question.id] ?? { workspace: initialQuestionWorkspace(question) }
  return { ...shelf, work: { ...shelf.work, [question.id]: change(previous) } }
}

export function storeSubmission(submission: HomeworkSubmission): HomeworkWork['submission'] {
  if (typeof submission === 'number' || Array.isArray(submission)) return submission
  return {
    name: submission.name,
    cells:
      submission.value.kind === 'scalar'
        ? [[scalarNotation(submission.value)]]
        : submission.value.cells.map((row) =>
            row.map((value) =>
              submission.value.exact?.type === 'root-denominator'
                ? value + ' / √(' + submission.value.exact.radicand + ')'
                : value.toString(),
            ),
          ),
  }
}
