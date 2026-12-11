export const animation = {
  draw: 300,
  move: 800,
  transform: 1200,
  highlight: 250,
  step: 500,
  stepInterval: 1500,
  speeds: [0.5, 1, 1.5, 2],
  ease: (progress: number) => progress * progress * (3 - 2 * progress),
}

export function dialogueStepDuration(text = '') {
  return Math.max(1800, text.length * 32 + 600)
}
