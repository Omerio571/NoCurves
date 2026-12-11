import type { Equation, ObjectEntry } from './math.ts'

export const stages = ['Explain', 'Demonstrate', 'Experiment', 'Practice'] as const

export const lessons = [
  {
    id: 'coordinates',
    number: '01',
    title: 'Scalars & coordinates',
    summary: 'Explore signed numbers on the number line.',
    retry: 'Think about which direction increases the coordinate.',
    objects: [
      { id: 's', name: 's', kind: 'scalar', cells: [['-2']] },
      { id: 't', name: 't', kind: 'scalar', cells: [['5']] },
    ],
    equations: [{ name: 'r', op: 'add', a: 's', b: 't' }],
    dialogue: [
      'A scalar is a single number. On the number line, its sign tells you which side of zero to look on.',
      'Start at s = −2. Adding t = 5 moves five units right. Play through the calculation to see where you land.',
      'Make t negative. Now the second move goes left. What happens when you set t to −s?',
      'Try a fresh pair on paper. You can also create two scalars in the workspace and use manual playback to check your steps.',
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
    objects: [
      { id: 'u', name: 'u', kind: 'vector', cells: [['3'], ['2']] },
      { id: 'v', name: 'v', kind: 'vector', cells: [['1'], ['3']] },
    ],
    equations: [{ name: 'w', op: 'add', a: 'u', b: 'v' }],
    dialogue: [
      'Think of vectors as instructions for moving. Follow u, then follow v. The sum is one arrow from where you started to where you ended.',
      'Play the steps to move v to the tip of u. The translated arrow still moves the same distance in the same direction. Switch constructions to compare.',
      'Drag the tip of either arrow or edit its coordinates. Can you make the sum horizontal? Try making the second y-coordinate the opposite of the first.',
      'Add the horizontal components together, then the vertical ones. Enter both coordinates to check your result.',
    ],
    question: 'Add (2, −1) and (−3, 4). What are the two components of their sum?',
    hint: 'Combine the first coordinates with each other, then do the same for the second coordinates.',
    answer: ['-1', '3'],
  },
] satisfies {
  id: string
  number: string
  title: string
  summary: string
  retry: string
  objects: ObjectEntry[]
  equations: Equation[]
  dialogue: string[]
  question: string
  hint: string
  answer: string[]
}[]
