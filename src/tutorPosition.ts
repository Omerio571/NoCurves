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
export type TutorSize = { width: number; height: number }

export function resizeTutorFromCorner(
  fixedCorner: TutorPosition,
  requested: TutorSize,
): { position: TutorPosition; size: TutorSize } {
  const size = {
    width: Math.min(fixedCorner.x, Math.max(220, requested.width)),
    height: Math.min(fixedCorner.y, Math.max(130, requested.height)),
  }
  return { position: { x: fixedCorner.x - size.width, y: fixedCorner.y - size.height }, size }
}
