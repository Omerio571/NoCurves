import type { Equation, ObjectEntry } from './math.ts'

export const stages = ['Explain', 'Demonstrate', 'Experiment', 'Practice'] as const

export type LessonExample = {
  title: string
  difficulty: 2 | 3 | 4
  intro: string
  values?: Record<string, string[]>
  construction?: 'triangle' | 'components' | 'parallelogram'
}

export type LessonVideo = { title: string; publisher: string; duration: string; url: string }

export type Lesson = {
  id: string
  number: string
  title: string
  summary: string
  retry: string
  objects: ObjectEntry[]
  equations: Equation[]
  dialogue: string[]
  examples: LessonExample[]
  video?: LessonVideo
  videos?: LessonVideo[]
  question: string
  hint: string
  answer: string[]
}

export const lessons: Lesson[] = [
  {
    id: 'coordinates',
    number: '01',
    title: 'Scalars & coordinates',
    summary: 'Explore signed numbers on the number line.',
    retry: 'Think about which direction increases the coordinate.',
    video: {
      title: 'Adding negative numbers on the number line',
      publisher: 'Khan Academy',
      duration: '5:25',
      url: 'https://en.khanacademy.org/math/arithmetic/arith-review-negative-numbers/arith-review-add-negatives-intro/v/adding-negative-numbers-on-number-line-examples',
    },
    examples: [
      {
        title: 'Cross zero',
        difficulty: 2,
        intro:
          'Start at −2 and move 5 units right. Predict which side of zero you will end up on, then play the calculation.',
      },
      {
        title: 'Move left by a fraction',
        difficulty: 3,
        values: { s: ['3/2'], t: ['-2'] },
        intro: 'Start at 3/2 and add −2. Look for where the arrow crosses zero.',
      },
    ],
    objects: [
      { id: 's', name: 's', kind: 'scalar', cells: [['-2']] },
      { id: 't', name: 't', kind: 'scalar', cells: [['5']] },
    ],
    equations: [{ name: 'r', op: 'add', a: 's', b: 't' }],
    dialogue: [
      'A scalar is a single number. On a number line, s gives your position and t gives a signed move, so r = s + t is where you land.',
      'Start at s = −2. Adding t = 5 moves five units right. Play through the calculation to see where you land.',
      'Set t to the opposite of s and check where you land. Then change t by half a unit and predict how the endpoint shifts.',
      'Predict the endpoint before you enter your answer. Use the number line to check it.',
    ],
    question: 'Start at −4 and move 6 units right. Where do you land?',
    hint: 'Moving right increases your coordinate. Count six steps beginning at −4.',
    answer: ['2'],
  },
  {
    id: 'vectors',
    number: '02',
    title: 'Vector addition',
    summary: 'Follow two arrows to find where they take you.',
    retry: 'Try combining the matching coordinates again.',
    video: {
      title: 'Adding vectors algebraically & graphically',
      publisher: 'Khan Academy',
      duration: '7:11',
      url: 'https://en.khanacademy.org/v/adding-vectors',
    },
    examples: [
      {
        title: 'Follow two arrows',
        difficulty: 2,
        construction: 'triangle',
        intro:
          'First follow u. Slide v so it starts at the tip of u, then compare their endpoint with the sum.',
      },
      {
        title: 'Cancel one component',
        difficulty: 3,
        construction: 'components',
        values: { u: ['3', '2'], v: ['-1', '-2'] },
        intro:
          'The horizontal moves partly cancel. Predict what the vertical moves do, then step through each axis.',
      },
    ],
    objects: [
      { id: 'u', name: 'u', kind: 'vector', cells: [['3'], ['2']] },
      { id: 'v', name: 'v', kind: 'vector', cells: [['1'], ['3']] },
    ],
    equations: [{ name: 'w', op: 'add', a: 'u', b: 'v' }],
    dialogue: [
      'A vector describes a move. Adding two vectors combines their moves: (uₓ + vₓ, uᵧ + vᵧ) gives the displacement from start to finish.',
      'Play the steps to move v to the tip of u. The translated arrow still moves the same distance in the same direction. Switch constructions to compare.',
      'Drag a tip or edit its coordinates until the sum is horizontal. Which components have to cancel, and which are free to change?',
      'Add the horizontal components together, then the vertical ones. Enter both coordinates to check your result.',
    ],
    question: 'Add (2, −1) and (−3, 4). What are the two components of their sum?',
    hint: 'Combine the first coordinates with each other, then do the same for the second coordinates.',
    answer: ['-1', '3'],
  },
]

export function lessonExampleObjects(
  objects: ObjectEntry[],
  example: LessonExample,
): ObjectEntry[] {
  return objects.map((object) => ({
    ...object,
    cells:
      example.values?.[object.name]?.map((cell) => [cell]) ?? object.cells.map((row) => [...row]),
  }))
}
