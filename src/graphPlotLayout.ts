import { graphStyle } from './config/graph.ts'
import type { Point } from './graphCamera.ts'
import type { Plot } from './graphMotion.ts'

function projectPlot(plot: Plot, point: (coords: number[]) => Point) {
  const [endX, endY] = point(plot.coords)
  const [baseX, baseY] = point(plot.start ?? [])
  const horizontal = Math.abs(endX - baseX) >= Math.abs(endY - baseY)
  const offsetX = plot.showOffset && !horizontal ? graphStyle.componentTotalOffset : 0
  const offsetY = plot.showOffset && horizontal ? -graphStyle.componentTotalOffset : 0
  const x = endX + offsetX
  const y = endY + offsetY
  const startX = baseX + offsetX
  const startY = baseY + offsetY
  return {
    plot,
    x,
    y,
    startX,
    startY,
    endX,
    endY,
    baseX,
    baseY,
    length: Math.hypot(x - startX, y - startY),
  }
}

type ProjectedPlot = ReturnType<typeof projectPlot>
type LabelBox = { left: number; top: number; right: number; bottom: number }

function shareShaft(a: ProjectedPlot, b: ProjectedPlot) {
  if (Math.min(a.length, b.length) < 5 || Math.hypot(a.startX - b.startX, a.startY - b.startY) > 3)
    return false
  const ax = a.x - a.startX
  const ay = a.y - a.startY
  const bx = b.x - b.startX
  const by = b.y - b.startY
  return ax * bx + ay * by > 0 && Math.abs(ax * by - ay * bx) / Math.max(a.length, b.length) < 3
}

function labelPosition(
  x: number,
  y: number,
  name: string,
  occupied: LabelBox[],
  preferBelow: boolean,
  height: number,
): Point | undefined {
  const { labelOffset, width } = graphStyle
  const leftGap = 4
  // Reserve room for italic glyphs and the outline stroke around the text.
  const textWidth = Math.min(width - 8, name.length * 10 + 4)
  for (const offset of [0, 19, -19, 38, -38, 57, -57, 76, -76]) {
    for (const anchor of [x + labelOffset, x - labelOffset - textWidth]) {
      const left = Math.min(width - textWidth - leftGap, Math.max(leftGap, anchor))
      const baseline = y + (preferBelow ? 25 : -labelOffset) + offset
      const box = { left, top: baseline - 16, right: left + textWidth, bottom: baseline + 5 }
      if (box.top < 4 || box.bottom > height - 4) continue
      if (
        occupied.some(
          (other) =>
            box.left < other.right &&
            box.right > other.left &&
            box.top < other.bottom &&
            box.bottom > other.top,
        )
      )
        continue
      occupied.push(box)
      return [left, baseline]
    }
  }
}

export function layoutGraphPlots(
  plots: Plot[],
  point: (coords: number[]) => Point,
  hideReferenceLabels: boolean,
  viewportHeight = graphStyle.height,
) {
  const projected = plots.map((plot) => projectPlot(plot, point))
  const arrows = projected.filter(({ plot }) => !plot.scalar && !plot.role)
  const occupied: LabelBox[] = []
  return projected
    .map((item, i) => {
      const { plot, length } = item
      const outer =
        !plot.role &&
        !plot.scalar &&
        arrows.some(
          (other) =>
            other !== item &&
            shareShaft(item, other) &&
            ((plot.reference && !other.plot.reference) ||
              (Boolean(plot.reference) === Boolean(other.plot.reference) &&
                (length > other.length + 1 ||
                  (Math.abs(length - other.length) <= 1 && i > projected.indexOf(other))))),
        )
      return {
        ...item,
        width: plot.role ? graphStyle.guideWidth : graphStyle.vectorWidth + (outer ? 3 : 0),
        color: outer ? `color-mix(in srgb, ${plot.color} 64%, var(--graph-paper))` : plot.color,
      }
    })
    .sort(
      (a, b) =>
        Number(Boolean(a.plot.reference)) - Number(Boolean(b.plot.reference)) || a.width - b.width,
    )
    .map((item) => ({
      ...item,
      label:
        (item.plot.role && item.plot.role !== 'checkpoint') ||
        (hideReferenceLabels && item.plot.reference)
          ? undefined
          : labelPosition(
              item.x,
              item.y,
              item.plot.name,
              occupied,
              item.plot.role === 'checkpoint',
              viewportHeight,
            ),
    }))
    .sort(
      (a, b) =>
        Number(Boolean(b.plot.reference)) - Number(Boolean(a.plot.reference)) || b.width - a.width,
    )
}
