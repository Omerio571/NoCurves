import type { Lesson, LessonVideo } from './lessons.ts'
import type { Question } from './homework/model.ts'

export const moduleQuestionLimit = 200
export const lessonQuestionRanges = {
  Written: [3, 10],
  'Multiple choice': [2, 5],
  'True or false': [2, 5],
} as const

export type ModuleSectionContent = {
  id: string
  title: string
  lesson?: Lesson
  homework?: Question[]
}

export type ModuleContent = {
  version: 1
  id: string
  title: string
  description: string
  symbol: string
  video?: LessonVideo
  sections: ModuleSectionContent[]
}

export type ModuleTarget = Pick<ModuleContent, 'id' | 'title' | 'description' | 'symbol' | 'video'>

export function countModuleQuestions(sections: ModuleSectionContent[]) {
  return sections.reduce((total, section) => total + (section.homework?.length ?? 0), 0)
}

// Updates can carry one lesson or homework set. Omitted parts remain installed.
export function mergeModuleContent(
  previous: ModuleContent | undefined,
  incoming: ModuleContent,
): ModuleContent {
  if (!previous) return incoming
  const sections = new Map(previous.sections.map((section) => [section.id, section]))
  for (const section of incoming.sections) {
    sections.set(section.id, { ...sections.get(section.id), ...section })
  }
  return { ...incoming, sections: [...sections.values()] }
}
