import { evaluate } from './math.ts'
import { lessonExampleObjects } from './lessons.ts'
import type { Lesson, LessonVideo } from './lessons.ts'
import { isQuestion } from './homework/transfer.ts'
import { equivalentAnswer, grade, gradeWorkspaceValue } from './homework/validation.ts'
import type { Question } from './homework/model.ts'
import type { ModuleContent, ModuleTarget } from './moduleContent.ts'
import { moduleQuestionLimit } from './moduleContent.ts'

export type ModuleInspection = {
  title: string
  content?: ModuleContent
  errors: string[]
  warnings: string[]
  checked: number
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const filled = (value: unknown): value is string =>
  typeof value === 'string' && Boolean(value.trim())
const id = (value: unknown): value is string =>
  typeof value === 'string' && value !== 'constructor' && /^[a-z][a-z0-9-]{0,79}$/.test(value)
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(filled)
const keys = (value: Record<string, unknown>, allowed: string) =>
  Object.keys(value).every((key) => allowed.split(' ').includes(key))
const list = (value: unknown, max: number): value is unknown[] =>
  Array.isArray(value) && value.length <= max

function isVideo(value: unknown): value is LessonVideo {
  if (
    !record(value) ||
    !keys(value, 'title publisher duration url') ||
    !filled(value.title) ||
    !filled(value.publisher) ||
    typeof value.duration !== 'string' ||
    !/^[0-9]{1,2}:[0-5][0-9]$/.test(value.duration) ||
    typeof value.url !== 'string'
  )
    return false
  try {
    const parsed = new URL(value.url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

function isLesson(value: unknown, sectionId: string): value is Lesson {
  if (
    !record(value) ||
    !keys(
      value,
      'id number title summary retry objects equations dialogue examples video videos question hint answer',
    ) ||
    value.id !== sectionId ||
    !filled(value.number) ||
    !filled(value.title) ||
    !filled(value.summary) ||
    !filled(value.retry) ||
    !filled(value.question) ||
    typeof value.hint !== 'string' ||
    !strings(value.dialogue) ||
    value.dialogue.length !== 4 ||
    !strings(value.answer) ||
    value.answer.length < 1 ||
    value.answer.length > 3 ||
    !list(value.objects, 80) ||
    !list(value.equations, 80) ||
    !list(value.examples, 3)
  )
    return false
  const workspaceQuestion = {
    id: sectionId,
    module: 'Module',
    section: 'Lesson',
    type: 'Written',
    difficulty: 'Easy',
    format: 'Number or expression',
    prompt: value.question,
    hint: '',
    givens: value.objects,
    equations: value.equations,
    steps: [],
  }
  if (!isQuestion(workspaceQuestion)) return false
  const givens = (workspaceQuestion as Question).givens
  if (value.video !== undefined && !isVideo(value.video)) return false
  if (
    value.videos !== undefined &&
    (!list(value.videos, value.video ? 9 : 10) || !value.videos.every(isVideo))
  )
    return false
  return value.examples.every(
    (example) =>
      record(example) &&
      keys(example, 'title difficulty intro values construction') &&
      filled(example.title) &&
      filled(example.intro) &&
      [2, 3, 4].includes(Number(example.difficulty)) &&
      typeof example.difficulty === 'number' &&
      (example.construction === undefined ||
        example.construction === 'triangle' ||
        example.construction === 'components' ||
        example.construction === 'parallelogram') &&
      (example.values === undefined ||
        (record(example.values) &&
          Object.entries(example.values).every(([name, cells]) => {
            const object = givens.find((item) => item.name === name)
            return (
              object &&
              object.cells[0].length === 1 &&
              strings(cells) &&
              cells.length === object.cells.length
            )
          }))),
  )
}

function validQuestion(value: unknown): value is Question {
  return (
    isQuestion(value) &&
    id(value.id) &&
    keys(
      value,
      'id module section difficulty type prompt givens equations format expected orthogonalTo choices correct hint progressiveHints steps solutionResult',
    ) &&
    value.givens.length <= 80 &&
    value.equations.length <= 80 &&
    value.steps.length <= 100 &&
    (value.solutionResult === undefined ||
      (value.type === 'Written' &&
        value.equations.some((item) => item.name === value.solutionResult)))
  )
}

function inspect(raw: unknown): ModuleInspection {
  const title = record(raw) && filled(raw.title) ? raw.title : 'Untitled module'
  const report: ModuleInspection = { title, errors: [], warnings: [], checked: 0 }
  const { errors, warnings } = report
  const mathErrors: string[] = []
  if (
    !record(raw) ||
    !keys(raw, 'version id title description symbol video sections') ||
    raw.version !== 1 ||
    !id(raw.id) ||
    !filled(raw.title) ||
    !filled(raw.description) ||
    !filled(raw.symbol) ||
    !list(raw.sections, 50) ||
    !raw.sections.length
  ) {
    errors.push('Use format version 1 with an ID, title, description, symbol, and 1–50 sections.')
    return report
  }
  if (raw.video !== undefined && !isVideo(raw.video)) {
    errors.push(
      'The module overview video needs an HTTPS link, title, publisher, and runtime (m:ss).',
    )
    return report
  }
  const sections: ModuleContent['sections'] = []
  const sectionIds = new Set<string>()
  const questionIds = new Set<string>()
  const questionCount = raw.sections.reduce<number>(
    (total, section) =>
      total + (record(section) && Array.isArray(section.homework) ? section.homework.length : 0),
    0,
  )
  if (questionCount > moduleQuestionLimit) {
    errors.push('A module can contain at most 200 questions across all sections.')
    return report
  }
  for (const [index, section] of raw.sections.entries()) {
    const path = 'Section ' + (index + 1)
    if (
      !record(section) ||
      !keys(section, 'id title lesson homework') ||
      !id(section.id) ||
      !filled(section.title) ||
      (section.lesson === undefined && section.homework === undefined)
    ) {
      errors.push(path + ' needs an ID, title, and a lesson or homework array.')
      continue
    }
    if (sectionIds.has(section.id)) errors.push(path + ' repeats section ID ' + section.id + '.')
    sectionIds.add(section.id)
    const content: ModuleContent['sections'][number] = { id: section.id, title: section.title }
    if (section.lesson !== undefined) {
      const lesson = section.lesson
      if (!isLesson(lesson, section.id))
        errors.push(
          path +
            ' has an invalid lesson. Check its ID, workspace, four dialogue lines, practice answer, examples, and optional HTTPS video.',
        )
      else {
        content.lesson = lesson
        const checkWorkspace = (objects: Lesson['objects'], label: string) => {
          const result = evaluate(objects, lesson.equations)
          for (const [name, message] of result.errors)
            mathErrors.push(label + ' › ' + name + ': ' + message)
          if (!result.errors.size && lesson.equations.length) report.checked++
        }
        checkWorkspace(lesson.objects, path + ' lesson')
        for (const example of lesson.examples)
          checkWorkspace(
            lessonExampleObjects(lesson.objects, example),
            path + ' example ' + example.title,
          )
        try {
          if (
            !equivalentAnswer(
              lesson.answer.length === 1 ? 'Number or expression' : 'Vector',
              lesson.answer.map((value) => [value]),
              lesson.answer.map((value) => [value]),
            )
          )
            throw Error('Invalid answer')
        } catch {
          mathErrors.push(path + ' practice answer must contain valid numerical expressions.')
        }
        warnings.push(path + ' practice prompt needs human review against its expected answer.')
      }
    }
    if (section.homework !== undefined) {
      if (!list(section.homework, moduleQuestionLimit))
        errors.push(path + ' homework must be an array of at most 200 questions.')
      else {
        const homework: Question[] = []
        for (const [offset, rawQuestion] of section.homework.entries()) {
          const label = path + ', question ' + (offset + 1)
          const question = record(rawQuestion)
            ? { ...rawQuestion, module: raw.title, section: section.title }
            : rawQuestion
          if (!validQuestion(question)) {
            errors.push(
              label + ' has invalid givens, equations, answer fields, or demonstration cues.',
            )
            continue
          }
          if (questionIds.has(question.id))
            errors.push(label + ' repeats question ID ' + question.id + '.')
          questionIds.add(question.id)
          homework.push(question)
          const result = evaluate(question.givens, question.equations)
          for (const [name, message] of result.errors)
            mathErrors.push(label + ' › ' + name + ': ' + message)
          if (!question.steps.length && !question.equations.length)
            errors.push(label + ' needs a solution explanation or at least one solution equation.')
          if (question.type === 'Written') {
            if (
              question.expected &&
              !question.orthogonalTo &&
              grade(
                question,
                question.format === 'Eigenvector'
                  ? question.expected.cells.map(([value]) => [value])
                  : question.expected.cells,
              ) !== 'correct'
            )
              mathErrors.push(label + ' has an invalid expected answer.')
            if (question.orthogonalTo) {
              const vector = result.values.get(question.orthogonalTo)
              if (
                !vector ||
                vector.exact ||
                vector.kind !== 'vector' ||
                vector.cells.length < 2 ||
                vector.cells.every(([cell]) => !cell.n)
              )
                mathErrors.push(
                  label +
                    ' needs a nonzero rational vector with at least two components for orthogonality grading.',
                )
            }
            if (!question.expected && !question.orthogonalTo)
              errors.push(label + ' needs an expected answer or an orthogonality rule.')
            const name = question.solutionResult ?? question.equations.at(-1)?.name
            const value = name ? result.values.get(name) : undefined
            const verified = value && gradeWorkspaceValue(question, value) === 'correct'
            if (verified) report.checked++
            else if (question.solutionResult)
              mathErrors.push(label + ' solutionResult does not satisfy the grading rule.')
            else
              warnings.push(
                label +
                  ' answer could not be matched to the final equation. Review it manually or specify solutionResult.',
              )
          } else if (question.correct === undefined)
            errors.push(label + ' needs a correct option index.')
          else
            warnings.push(
              label + ' answer index is valid. Review the claim and explanation manually.',
            )
        }
        if (homework.filter((item) => item.difficulty === 'Deadly').length > 1)
          errors.push(path + ' has more than one optional Deadly challenge.')
        content.homework = homework
      }
    }
    sections.push(content)
  }
  if (!errors.length)
    report.content = {
      version: 1,
      id: raw.id,
      title: raw.title,
      description: raw.description,
      symbol: raw.symbol,
      ...(raw.video ? { video: raw.video } : {}),
      sections,
    }
  errors.push(...mathErrors)
  return report
}

export function inspectModuleFile(source: string, target?: ModuleTarget): ModuleInspection[] {
  try {
    const raw: unknown = JSON.parse(source)
    if (target) {
      const items = Array.isArray(raw) ? raw : [raw]
      if (items.length && items.length <= 50) {
        const sections = items.flatMap<unknown>((item) => {
          if (!record(item)) return [item]
          if (item.version === 1 && Array.isArray(item.sections)) return item.sections
          if (Array.isArray(item.dialogue))
            return [{ id: item.id, title: item.title, lesson: item }]
          return [item]
        })
        return [inspect({ version: 1, ...target, sections })]
      }
      return [
        {
          title: target.title,
          errors: ['Select 1–50 lessons or sections per file.'],
          warnings: [],
          checked: 0,
        },
      ]
    }
    if (!Array.isArray(raw)) return [inspect(raw)]
    if (raw.length && raw.length <= 25) return raw.map(inspect)
    return [
      {
        title: 'Module bundle',
        errors: ['A bundle must contain 1–25 modules.'],
        warnings: [],
        checked: 0,
      },
    ]
  } catch {
    return [
      {
        title: 'Module file',
        errors: ['Could not read this JSON file. Check its syntax.'],
        warnings: [],
        checked: 0,
      },
    ]
  }
}
