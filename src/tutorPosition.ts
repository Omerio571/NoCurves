export type TutorPosition = { x: number; y: number }

export function constrainTutorPosition(
  position: TutorPosition,
  viewport: { width: number; height: number },
  windowSize: { width: number; height: number },
): TutorPosition {
  return {
    x: Math.max(0, Math.min(position.x, viewport.width - windowSize.width)),
    y: Math.max(0, Math.min(position.y, viewport.height - windowSize.height)),
  }
}
