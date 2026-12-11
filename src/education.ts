import { lessons } from './lessons.ts'
import type { LessonVideo } from './lessons.ts'
import type { ModuleContent } from './moduleContent.ts'
import type { Question } from './homework/model.ts'
import { vectorAdditionQuestions } from './homework/vectorAddition.ts'
import { sectionCompletion } from './homework/completion.ts'
import type { HomeworkShelf } from './homework/completion.ts'

export type EducationSection = {
  lesson: string
  bankSection: string
  bank: Question[]
  homeworkOnly?: boolean
}

export type EducationModule = {
  id: string
  title: string
  symbol: string
  video?: LessonVideo
  description: string
  sections: EducationSection[]
  imported?: boolean
}

export const educationModules: EducationModule[] = [
  {
    id: 'foundations',
    title: 'Foundations',
    video: {
      title: 'Intro to negative numbers',
      publisher: 'Khan Academy',
      duration: '9:35',
      url: 'https://www.khanacademy.org/math/get-ready-for-7th-grade/xa46d6dd638f86863%3Aget-ready-for-negative-number-operations/xa46d6dd638f86863%3Aintro-to-negative-numbers/v/negative-numbers-introduction',
    },
    symbol: '↔',
    description: 'Work with signed numbers and positions on the number line.',
    sections: [{ lesson: 'coordinates', bankSection: 'Scalars & coordinates', bank: [] }],
  },
  {
    id: 'vectors',
    title: 'Vectors',
    video: {
      title: 'Vectors, what even are they?',
      publisher: '3Blue1Brown',
      duration: '9:52',
      url: 'https://www.3blue1brown.com/lessons/vectors/',
    },
    symbol: '↗',
    description: 'Combine directed movements and see how their components add.',
    sections: [
      { lesson: 'vectors', bankSection: 'Vector addition', bank: vectorAdditionQuestions },
    ],
  },
]

export function moduleCatalog(imported: ModuleContent[] = []): EducationModule[] {
  const catalog = [...educationModules]
  for (const module of imported) {
    const original = catalog.find((item) => item.id === module.id)
    const sections = module.sections.map((section) => ({
      lesson: section.id,
      bankSection: section.title,
      bank: (section.homework ?? []).map((question) => ({
        ...question,
        module: module.title,
        section: section.title,
      })),
      homeworkOnly: !section.lesson,
    }))
    if (original) {
      catalog[catalog.indexOf(original)] = {
        ...original,
        sections: [...original.sections, ...sections],
      }
    } else catalog.push({ ...module, sections, imported: true })
  }
  return catalog
}

export function lessonCatalog(imported: ModuleContent[] = []) {
  return [
    ...lessons,
    ...imported.flatMap((module) =>
      module.sections.flatMap((section) => (section.lesson ? [section.lesson] : [])),
    ),
  ]
}

export function findEducationSection(lessonId?: string, catalog = educationModules) {
  for (const module of catalog) {
    const section = module.sections.find((item) => item.lesson === lessonId)
    if (section) return { module, section }
  }
}

export function getSectionQuestions(
  module: EducationModule,
  section: EducationSection,
  custom: Question[],
) {
  return [
    ...section.bank,
    ...custom.filter(
      (question) => question.module === module.title && question.section === section.bankSection,
    ),
  ]
}

export function moduleHomeworkProgress(module: EducationModule, shelf?: HomeworkShelf) {
  const sections = module.sections.filter((section) => section.bank.length > 0)
  const completions = sections.map((section) => sectionCompletion(section.bank, shelf))
  const count = completions.reduce((sum, result) => sum + result.count, 0)
  const total = completions.reduce((sum, result) => sum + result.total, 0)
  const state =
    completions.some((result) => result.challenge) &&
    completions.every(
      (result) =>
        result.state === 'Mastered' ||
        (result.state === 'Completed' && result.masteryAvailable === false),
    )
      ? 'Mastered'
      : count === total
        ? 'Completed'
        : 'In Progress'
  return total ? { count, total, percent: Math.round((count * 100) / total), state } : undefined
}
