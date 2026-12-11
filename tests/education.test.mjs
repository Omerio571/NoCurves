import assert from 'node:assert/strict'
import test from 'node:test'
import {
  educationModules,
  findEducationSection,
  getSectionQuestions,
  moduleHomeworkProgress,
} from '../src/education.ts'
import { lessons } from '../src/lessons.ts'
import { vectorAdditionQuestions } from '../src/homework/vectorAddition.ts'

test('every lesson belongs to a module and homework stays in its section', () => {
  for (const lesson of lessons) assert.ok(findEducationSection(lesson.id))
  const { module, section } = findEducationSection('vectors')
  const local = { id: 'local', module: 'Vectors', section: 'Vector addition' }
  const other = { id: 'other', module: 'Foundations', section: 'Scalars & coordinates' }
  assert.deepEqual(getSectionQuestions(module, section, [local, other]), [
    ...vectorAdditionQuestions,
    local,
  ])
  assert.equal(moduleHomeworkProgress(educationModules[0]), undefined)
})

test('module progress preserves completed and mastered as separate states', () => {
  const { module } = findEducationSection('vectors')
  const progress = Object.fromEntries(
    vectorAdditionQuestions.filter((q) => q.difficulty !== 'Deadly').map((q) => [q.id, 'complete']),
  )
  const deadly = vectorAdditionQuestions.find((q) => q.difficulty === 'Deadly')
  const shelf = { questions: [], progress }
  assert.equal(moduleHomeworkProgress(module, shelf).percent, 100)
  assert.equal(moduleHomeworkProgress(module, shelf).state, 'Completed')
  assert.equal(
    moduleHomeworkProgress(module, { ...shelf, challenges: { [deadly.id]: true } }).state,
    'Mastered',
  )
})
