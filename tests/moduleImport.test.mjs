import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { URL } from 'node:url'
import { findEducationSection, lessonCatalog, moduleCatalog } from '../src/education.ts'
import { sectionCompletion } from '../src/homework/completion.ts'
import { makeDemonstration } from '../src/homework/demonstration.ts'
import { gradeWorkspaceValue } from '../src/homework/validation.ts'
import { checkModuleBatch, exportModule, replaceModuleLibrary } from '../src/moduleLibrary.ts'
import { inspectModuleFile } from '../src/moduleValidation.ts'
import { load } from '../src/storage.ts'

const source = readFileSync(new URL('../example-module.json', import.meta.url), 'utf8')
const fresh = () => JSON.parse(source)

test('a complete module round-trips through export, import, lesson and homework playback', () => {
  const [preview] = inspectModuleFile(source)
  assert.deepEqual(preview.errors, [])
  assert.equal(preview.checked, 7)
  const library = checkModuleBatch([preview], [], [])
  const installed = replaceModuleLibrary(load(), library)
  const exported = exportModule(preview.content.id, installed.modules)
  const [roundTrip] = inspectModuleFile(exported)
  assert.deepEqual(roundTrip.errors, [])
  assert.deepEqual(roundTrip.content, preview.content)
  assert.deepEqual(
    lessonCatalog(installed.modules)
      .slice(-2)
      .map((lesson) => lesson.id),
    ['lab-two-moves', 'lab-missing-move'],
  )
  const second = findEducationSection('lab-missing-move', moduleCatalog(installed.modules))
  assert.equal(second.section.bank[0].id, 'lab-subtract-two')
  const { section } = findEducationSection('lab-two-moves', moduleCatalog(installed.modules))
  assert.equal(sectionCompletion(section.bank).total, 1)
  for (const question of section.bank) {
    const demo = makeDemonstration(question)
    assert.equal(demo.errors.size, 0)
    assert.equal(gradeWorkspaceValue(question, demo.values.get(question.solutionResult)), 'correct')
  }
  const frames = makeDemonstration(section.bank[0]).frames
  assert.ok(frames.some((frame) => frame.holdMs === 2400 && frame.construction === 'triangle'))
})

test('validation rejects unsupported cues and separates structural results from mathematical errors', () => {
  const invalid = fresh()
  invalid.sections[0].homework[0].steps[0].code = 'arbitrary command'
  assert.match(inspectModuleFile(JSON.stringify(invalid))[0].errors[0], /demonstration cues/)
  const wrong = fresh()
  wrong.sections[0].homework[0].expected.cells = [['1'], ['5']]
  const [report] = inspectModuleFile(JSON.stringify(wrong))
  assert.ok(report.content, 'the format is still structurally valid')
  assert.match(report.errors[0], /solutionResult/)
  assert.deepEqual(checkModuleBatch([report], [], []), [])
  const conflict = fresh()
  conflict.sections[0].id = 'coordinates'
  conflict.sections[0].lesson.id = 'coordinates'
  const [collision] = inspectModuleFile(JSON.stringify(conflict))
  assert.deepEqual(checkModuleBatch([collision], [], []), [])
  assert.match(collision.errors[0], /belongs to another module/)
})

test('partial imports preserve compatible work and reset changed grading contracts', () => {
  const original = inspectModuleFile(source)[0].content
  let data = replaceModuleLibrary(load(), [original])
  const lesson = data.lessons.at(-1)
  lesson.complete = true
  const id = 'lab-add-two'
  data.homework = {
    questions: [],
    progress: { [id]: 'complete' },
    work: { [id]: { workspace: lesson.workspace } },
  }
  const update = fresh()
  delete update.sections[0].lesson
  update.sections[0].homework[0].hint = 'New hint'
  const preview = inspectModuleFile(JSON.stringify([update]))
  const next = checkModuleBatch(preview, data.modules, [])
  data = replaceModuleLibrary(data, next)
  assert.ok(data.lessons.at(-1).complete)
  assert.equal(data.homework.progress[id], 'complete')
  assert.ok(data.homework.work[id])
  update.sections[0].homework[0].prompt = 'A different problem using the same vectors'
  data = replaceModuleLibrary(
    data,
    checkModuleBatch(inspectModuleFile(JSON.stringify(update)), data.modules, []),
  )
  assert.equal(data.homework.progress[id], undefined)
  assert.equal(data.homework.work[id], undefined)
  assert.ok(data.lessons.at(-1).complete)
  data = replaceModuleLibrary(data, [])
  assert.equal(
    data.lessons.some((item) => item.workspace.id === 'lab-two-moves'),
    false,
  )
})

test('the built-in modules also export valid schema content', () => {
  for (const id of ['foundations', 'vectors']) {
    const [report] = inspectModuleFile(exportModule(id))
    assert.deepEqual(report.errors, [], id)
  }
})

test('the 200-question cap applies across all lessons, including partial updates', () => {
  const sample = fresh()
  const base = sample.sections[0].homework[0]
  const questions = (prefix, amount) =>
    Array.from({ length: amount }, (_, index) => ({ ...base, id: prefix + '-' + (index + 1) }))
  sample.sections[0].homework = questions('add', 100)
  sample.sections[1].homework = questions('subtract', 100)
  const [full] = inspectModuleFile(JSON.stringify(sample))
  assert.deepEqual(full.errors, [])
  const installed = checkModuleBatch([full], [], [])
  assert.equal(installed.length, 1)

  sample.sections[1].homework.push({ ...base, id: 'over-limit' })
  const [rejected] = inspectModuleFile(JSON.stringify(sample))
  assert.match(rejected.errors[0], /200 questions across all sections/)

  const partial = { ...sample, sections: [sample.sections[1]] }
  const [update] = inspectModuleFile(JSON.stringify(partial))
  assert.deepEqual(update.errors, [])
  assert.deepEqual(checkModuleBatch([update], installed, []), installed)
  assert.match(update.errors[0], /including after an update/)
})

test('a destination module accepts individual lessons and lesson sets without replacing built-ins', () => {
  const sample = fresh()
  const target = {
    id: 'vectors',
    title: 'Vectors',
    symbol: '↗',
    description: 'Combine directed movements.',
  }
  const single = inspectModuleFile(JSON.stringify(sample.sections[0].lesson), target)
  assert.deepEqual(single[0].errors, [])
  const installed = checkModuleBatch(single, [], [], target)
  assert.equal(installed.length, 1)
  assert.equal(installed[0].id, 'vectors')

  const bulk = inspectModuleFile(JSON.stringify(sample.sections), target)
  assert.deepEqual(bulk[0].errors, [])
  const combined = checkModuleBatch(bulk, installed, [], target)
  const module = moduleCatalog(combined).find((item) => item.id === 'vectors')
  assert.deepEqual(
    module.sections.map((item) => item.lesson),
    ['vectors', 'lab-two-moves', 'lab-missing-move'],
  )
  assert.equal(module.sections[0].bank.length, 20)
  assert.equal(module.sections[2].bank[0].id, 'lab-subtract-two')
  assert.equal(JSON.parse(exportModule('vectors', combined)).sections.length, 3)

  const attempt = inspectModuleFile(
    JSON.stringify({ ...sample.sections[0].lesson, id: 'vectors' }),
    target,
  )
  assert.deepEqual(checkModuleBatch(attempt, combined, [], target), combined)
  assert.match(attempt[0].errors[0], /built-in lesson/)
})

test('multiple individual files can add lessons to the same module in one batch', () => {
  const target = {
    id: 'vectors',
    title: 'Vectors',
    symbol: '↗',
    description: 'Combine directed movements.',
  }
  const reports = fresh().sections.flatMap((section) =>
    inspectModuleFile(JSON.stringify(section), target),
  )
  const library = checkModuleBatch(reports, [], [], target)
  assert.ok(reports.every((item) => !item.errors.length))
  assert.equal(library[0].sections.length, 2)
})

test('module overview and multiple detailed lesson videos survive validation and export', () => {
  const sample = fresh()
  const video = sample.sections[0].lesson.videos[0]
  sample.sections[0].lesson.videos.push({ ...video, title: 'Another example' })
  const [report] = inspectModuleFile(JSON.stringify(sample))
  assert.deepEqual(report.errors, [])
  const exported = JSON.parse(exportModule(sample.id, checkModuleBatch([report], [], [])))
  assert.deepEqual(exported.video, sample.video)
  assert.equal(exported.sections[0].lesson.videos.length, 2)
  sample.sections[0].lesson.videos[1].url = 'javascript:alert(1)'
  assert.match(inspectModuleFile(JSON.stringify(sample))[0].errors[0], /invalid lesson/)
})
