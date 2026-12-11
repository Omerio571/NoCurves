import assert from 'node:assert/strict'
import test from 'node:test'
import {
  emptyHomework,
  recordHomeworkAttempt,
  sectionCompletion,
} from '../src/homework/completion.ts'
import { vectorAdditionQuestions } from '../src/homework/vectorAddition.ts'
import { gradeWorkspaceValue } from '../src/homework/validation.ts'
import {
  initialQuestionWorkspace,
  storeSubmission,
  updateHomeworkWork,
} from '../src/homework/workspace.ts'
import { evaluate } from '../src/math.ts'
import { load, save } from '../src/storage.ts'

const [first, second] = vectorAdditionQuestions

test('homework starts with editable copies of givens and keeps solution equations in the demonstration', () => {
  const student = initialQuestionWorkspace(first)
  assert.deepEqual(student.objects, first.givens)
  assert.deepEqual(student.equations, [])
  student.objects[0].cells[0][0] = '99'
  const demo = initialQuestionWorkspace(first, true)
  assert.notEqual(demo.objects[0].cells[0][0], '99')
  assert.deepEqual(demo.equations, first.equations)
  assert.ok(evaluate(demo.objects, demo.equations).calculations.size)
  assert.notEqual(demo.id, student.id)
})

test('question work, answers, camera, and playback survive storage independently', (context) => {
  let stored
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => stored,
      setItem: (_key, value) => {
        stored = value
      },
    },
  })
  context.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
    else delete globalThis.localStorage
  })
  const calculation = {
    selected: first.equations[0].name,
    replayAll: false,
    playback: { cursor: 1, speed: 0.5, paused: true, manual: true, elapsed: 41 },
  }
  let shelf = updateHomeworkWork(emptyHomework, first, (work) => ({
    ...work,
    workspace: { ...work.workspace, equations: first.equations, graph: { zoom: 2, panX: 17 } },
    answer: { cells: [['4'], ['2']] },
    submission: [['4'], ['2']],
    calculation,
  }))
  shelf = updateHomeworkWork(shelf, second, (work) => ({ ...work, answer: { choice: 2 } }))
  assert.ok(save({ ...load(), mode: 'homework', homeworkQuestion: first.id, homework: shelf }))
  const reloaded = load()
  assert.equal(reloaded.homeworkQuestion, first.id)
  assert.deepEqual(reloaded.homework.work, shelf.work)
  assert.equal(reloaded.homework.work[second.id].workspace.equations.length, 0)
  assert.equal(sectionCompletion(vectorAdditionQuestions, shelf).percent, 0)
})

test('a calculated result submits exactly and resetting the workspace retains completion', () => {
  const demo = initialQuestionWorkspace(first, true)
  const name = demo.equations.at(-1).name
  const value = evaluate(demo.objects, demo.equations).values.get(name)
  assert.equal(gradeWorkspaceValue(first, value), 'correct')
  assert.deepEqual(storeSubmission({ name, value }), { name, cells: first.expected.cells })
  const complete = recordHomeworkAttempt(emptyHomework, first, true, true)
  const reset = updateHomeworkWork(complete, first, (work) => ({
    ...work,
    workspace: initialQuestionWorkspace(first),
  }))
  assert.equal(reset.progress[first.id], 'complete')
  assert.equal(sectionCompletion(vectorAdditionQuestions, reset).count, 1)
})
