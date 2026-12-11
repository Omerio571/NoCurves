import { educationModules, lessonCatalog, moduleCatalog } from './education.ts'
import { lessons } from './lessons.ts'
import {
  countModuleQuestions,
  lessonQuestionRanges,
  mergeModuleContent,
  moduleQuestionLimit,
} from './moduleContent.ts'
import type { ModuleContent, ModuleTarget } from './moduleContent.ts'
import type { ModuleInspection } from './moduleValidation.ts'
import { lessonWorkspace } from './storage.ts'
import type { Saved } from './storage.ts'

export function exportModule(id: string, installed: ModuleContent[] = []): string {
  const imported = installed.find((item) => item.id === id)
  const module = educationModules.find((item) => item.id === id)
  if (!module) {
    if (imported) return JSON.stringify(imported, null, 2) + '\n'
    throw Error('Module not found.')
  }
  const { sections, ...metadata } = module
  return (
    JSON.stringify(
      {
        version: 1,
        ...metadata,
        sections: [
          ...sections.map((section) => ({
            id: section.lesson,
            title: section.bankSection,
            lesson: lessons.find((lesson) => lesson.id === section.lesson),
            homework: section.bank,
          })),
          ...(imported?.sections ?? []),
        ],
      },
      null,
      2,
    ) + '\n'
  )
}

export function checkModuleBatch(
  reports: ModuleInspection[],
  installed: ModuleContent[],
  customIds: string[],
  target?: ModuleTarget,
) {
  const next = [...installed]
  const seen = new Set<string>()
  const seenTargetSections = new Set<string>()
  for (const report of reports) {
    const incoming = report.content
    if (!incoming || report.errors.length) continue
    if (!target && seen.has(incoming.id)) {
      report.errors.push(
        'This batch repeats module ID ' +
          incoming.id +
          '. Import updates to it in separate batches.',
      )
      continue
    }
    seen.add(incoming.id)
    if (target && incoming.id !== target.id) {
      report.errors.push('Choose files for the selected destination module.')
      continue
    }
    if (target && incoming.sections.some((section) => seenTargetSections.has(section.id))) {
      report.errors.push(
        'This batch repeats a lesson or section ID. Combine its lesson and homework into one section.',
      )
      continue
    }
    incoming.sections.forEach((section) => seenTargetSections.add(section.id))
    const original = educationModules.find((item) => item.id === incoming.id)
    if (original && !target) {
      report.errors.push(
        'This ID belongs to a built-in module. Give the imported copy a new module, section, and question IDs.',
      )
      continue
    }
    const previous = next.find((item) => item.id === incoming.id)
    const others = moduleCatalog(next.filter((item) => item.id !== incoming.id))
    const sectionIds = new Set(
      others.flatMap((item) => item.sections.map((section) => section.lesson)),
    )
    const questionIds = new Set([
      ...customIds,
      ...others.flatMap((item) =>
        item.sections.flatMap((section) => section.bank.map((question) => question.id)),
      ),
    ])
    const merged = mergeModuleContent(previous, incoming)
    const builtInCount =
      original?.sections.reduce((count, section) => count + section.bank.length, 0) ?? 0
    if (countModuleQuestions(merged.sections) + builtInCount > moduleQuestionLimit) {
      report.errors.push(
        'A module can contain at most 200 questions across all sections, including after an update.',
      )
      continue
    }
    const ownQuestions = new Set<string>()
    for (const section of merged.sections) {
      if (original?.sections.some((item) => item.lesson === section.id))
        report.errors.push(
          'Section ID ' +
            section.id +
            ' belongs to a built-in lesson. Use a new ID to add a separate lesson.',
        )
      else if (sectionIds.has(section.id))
        report.errors.push('Section ID ' + section.id + ' belongs to another module.')
      for (const question of section.homework ?? []) {
        if (questionIds.has(question.id) || ownQuestions.has(question.id))
          report.errors.push('Question ID ' + question.id + ' is already used by another question.')
        ownQuestions.add(question.id)
      }
    }
    if (report.errors.length) continue
    for (const section of merged.sections) {
      if (!section.lesson || !section.homework) continue
      const counts = Object.entries(lessonQuestionRanges).flatMap(([type, [minimum, maximum]]) => {
        const count = section.homework!.filter((question) => question.type === type).length
        return count < minimum || count > maximum
          ? [type + ' ' + count + ' (target ' + minimum + '–' + maximum + ')']
          : []
      })
      if (counts.length)
        report.warnings.push(section.title + ' question mix: ' + counts.join(', ') + '.')
    }
    if (previous) {
      next[next.indexOf(previous)] = merged
      report.warnings.push(
        'This updates an installed module. Omitted sections stay installed. Changed exercises may reset their progress.',
      )
    } else next.push(merged)
  }
  return next
}

function sameContent(a: unknown, b: unknown) {
  const ordered = (_key: string, value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
      : value
  return JSON.stringify(a, ordered) === JSON.stringify(b, ordered)
}

export function replaceModuleLibrary(data: Saved, modules: ModuleContent[]): Saved {
  const previous = data.modules ?? []
  const nextLessons = lessonCatalog(modules)
  const oldLessons = lessonCatalog(previous)
  const active = data.lessons[data.lesson]?.workspace.id
  const oldById = new Map(oldLessons.map((item) => [item.id, item]))
  const previousProgress = new Map(data.lessons.map((item) => [item.workspace.id, item]))
  const oldQuestions = previous.flatMap((module) =>
    module.sections.flatMap((section) => section.homework ?? []),
  )
  const questions = new Map(
    modules
      .flatMap((module) => module.sections.flatMap((section) => section.homework ?? []))
      .map((item) => [item.id, item]),
  )
  let homework = data.homework
  if (homework) {
    const progress = { ...homework.progress }
    const challenges = { ...homework.challenges }
    const work = { ...homework.work }
    for (const previousQuestion of oldQuestions) {
      const next = questions.get(previousQuestion.id)
      const contract = (question: typeof previousQuestion) => ({
        prompt: question.prompt,
        givens: question.givens,
        type: question.type,
        format: question.format,
        deadly: question.difficulty === 'Deadly',
        expected: question.expected,
        correct: question.correct,
        choices: question.choices?.map((item) => item.text),
        orthogonalTo: question.orthogonalTo,
      })
      if (!next || !sameContent(contract(previousQuestion), contract(next))) {
        delete progress[previousQuestion.id]
        delete challenges[previousQuestion.id]
        delete work[previousQuestion.id]
      }
    }
    homework = { ...homework, progress, challenges, work }
  }
  return {
    ...data,
    modules,
    homework,
    lesson: Math.max(
      0,
      nextLessons.findIndex((item) => item.id === active),
    ),
    lessons: nextLessons.map((item) => {
      const old = oldById.get(item.id)
      const saved = previousProgress.get(item.id)
      if (!old || !saved) return { workspace: lessonWorkspace(item), complete: false, stage: 0 }
      const samePractice = old.question === item.question && sameContent(old.answer, item.answer)
      const sameWorkspace =
        sameContent(old.objects, item.objects) && sameContent(old.equations, item.equations)
      return {
        workspace: sameWorkspace
          ? { ...saved.workspace, title: item.title }
          : lessonWorkspace(item),
        complete: samePractice && saved.complete,
        stage: samePractice && sameWorkspace ? saved.stage : 0,
      }
    }),
  }
}
