import type { Kind } from './mathObjects.ts'

export const objectPresets = {
  scalar: { label: 'Scalar', kind: 'scalar', names: ['s', 't', 'k'], cells: [['1']] },
  variable: { label: 'Variable', kind: 'scalar', names: ['x', 'y', 'z'], cells: [['']] },
  vector: { label: 'Vector', kind: 'vector', names: ['u', 'v', 'w'], cells: [['1'], ['1']] },
  matrix: {
    label: 'Matrix',
    kind: 'matrix',
    names: ['A', 'B', 'C'],
    cells: [
      ['1', '0'],
      ['0', '1'],
    ],
  },
  identity: {
    label: 'Identity matrix',
    kind: 'matrix',
    names: ['I', 'J'],
    cells: [
      ['1', '0'],
      ['0', '1'],
    ],
  },
  zeroVector: { label: 'Zero vector', kind: 'vector', names: ['z', 'u'], cells: [['0'], ['0']] },
  zeroMatrix: {
    label: 'Zero matrix',
    kind: 'matrix',
    names: ['O', 'Z'],
    cells: [
      ['0', '0'],
      ['0', '0'],
    ],
  },
} satisfies Record<string, { label: string; kind: Kind; names: string[]; cells: string[][] }>

export type ObjectPreset = keyof typeof objectPresets
