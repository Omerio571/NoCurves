export const animation = {
  draw: 300,
  move: 800,
  transform: 1200,
  highlight: 250,
  step: 500,
  stepInterval: 1500,
  componentInterval: 1000,
  speeds: [0.5, 1, 1.5, 2],
  ease: (progress: number) => progress * progress * (3 - 2 * progress),
}

export function dialogueStepDuration(text = '') {
  return Math.max(1800, text.length * 32 + 600)
}
import type { Step } from '../mathObjects.ts'

export function calculationStepDuration(step?: Step, minimum = animation.stepInterval) {
  const visual = step?.visual?.kind
  const count = step?.staggerArrows
    ? (step.arrows?.length ?? 0)
    : visual === 'decompose' || visual === 'assemble'
      ? (step?.operands?.[0]?.cells.length ?? step?.cells?.length ?? 0)
      : 0
  if (count < 2) return minimum
  const reveal = step?.staggerArrows ? animation.move : animation.draw
  return Math.max(minimum, (count - 1) * animation.componentInterval + reveal + animation.highlight)
}
