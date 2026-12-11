import { graphStyle } from './config/graph.ts'
import type { Point } from './graphCamera.ts'
import { gridInterval, gridLabel, gridValues, visibleAxis, visiblePlane } from './graphGrid.ts'

const { width, height } = graphStyle
const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function GraphGrid({
  point,
  dimension,
  reference,
  transformedPoint,
  compareGrids = false,
}: {
  point: (coords: number[]) => Point
  dimension: number
  reference: boolean
  transformedPoint?: (coords: number[]) => Point
  compareGrids?: boolean
}) {
  const origin = point([])
  const originalBounds = compareGrids
    ? visiblePlane(origin, point([1, 0]), point([0, 1]))
    : undefined
  const originalInterval =
    originalBounds &&
    gridInterval(
      originalBounds.pixelsPerUnit,
      Math.max(
        originalBounds.x[1] - originalBounds.x[0],
        originalBounds.y[1] - originalBounds.y[0],
      ),
    )
  function plane(project: (coords: number[]) => Point, transformed = false) {
    const bounds = visiblePlane(project([]), project([1, 0]), project([0, 1]))
    if (!bounds) return null
    const { x, y, pixelsPerUnit } = bounds
    const interval =
      originalInterval ?? gridInterval(pixelsPerUnit, Math.max(x[1] - x[0], y[1] - y[0]))
    const dashed = compareGrids && reference && !transformed
    const color = compareGrids
      ? dashed
        ? graphStyle.comparisonReferenceGrid
        : graphStyle.comparisonGrid
      : transformed
        ? graphStyle.areaStroke
        : graphStyle.grid
    function line(key: string, start: number[], end: number[]) {
      const [x1, y1] = project(start),
        [x2, y2] = project(end)
      return (
        <line
          key={key}
          x1={x1}
          x2={x2}
          y1={y1}
          y2={y2}
          stroke={color}
          strokeWidth={compareGrids ? (dashed ? 1 : 1.3) : transformed ? 0.7 : 1}
          strokeDasharray={dashed ? graphStyle.comparisonReferenceDash : undefined}
        />
      )
    }
    return (
      <>
        {gridValues(x, interval).map((n) => line('x' + n, [n, y[0]], [n, y[1]]))}
        {gridValues(y, interval).map((n) => line('y' + n, [x[0], n], [x[1], n]))}
      </>
    )
  }
  return (
    <>
      {dimension > 1 && (
        <g
          opacity={
            reference
              ? compareGrids
                ? graphStyle.comparisonReferenceOpacity
                : graphStyle.referenceOpacity
              : compareGrids
                ? graphStyle.comparisonActiveOpacity
                : graphStyle.activeOpacity
          }
        >
          {plane(point)}
        </g>
      )}
      {transformedPoint && dimension > 1 && (
        <g
          data-transformed-grid
          opacity={compareGrids ? graphStyle.comparisonActiveOpacity : graphStyle.activeOpacity}
        >
          {plane(transformedPoint, true)}
        </g>
      )}
      {axes.slice(0, dimension).map((axis, i) => {
        const tip = point(axis)
        const range = visibleAxis(origin, tip)
        const scale = Math.hypot(tip[0] - origin[0], tip[1] - origin[1])
        // Labels follow the axes. In Cartesian views, edge labels retain the scale after panning an axis offscreen.
        const edge = dimension < 3 && !range
        const ticks =
          range ??
          (edge
            ? visibleAxis(
                i === 0 ? [origin[0], height - 18] : [14, origin[1]],
                i === 0 ? [tip[0], height - 18] : [14, tip[1]],
              )
            : null)
        if (!ticks) return null
        const interval = gridInterval(scale, ticks[1] - ticks[0])
        const at = (n: number) => point(axis.map((component) => component * n))
        const [x1, y1] = at(ticks[0]),
          [x2, y2] = at(ticks[1])
        return (
          <g key={i}>
            {range && (
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={graphStyle.axis} strokeWidth="1.5" />
            )}
            {gridValues(ticks, interval)
              .filter((n) => i === 0 || n !== 0)
              .map((n) => {
                const [x, y] = at(n)
                if (
                  (x < 0 && i === 0) ||
                  (x > width && i === 0) ||
                  (y < 0 && i === 1) ||
                  (y > height && i === 1) ||
                  (dimension === 3 && (x < 15 || x > width - 15 || y < 12 || y > height - 16))
                )
                  return null
                return (
                  <g key={n} className="ticks">
                    {dimension === 1 && range && (
                      <line x1={x} x2={x} y1={y - 5} y2={y + 5} stroke={graphStyle.axis} />
                    )}
                    <text
                      x={clamp(x + (i === 0 ? 0 : -8), 15, width - 20)}
                      y={clamp(y + (i === 0 ? 16 : 3), 12, height - 5)}
                      textAnchor={i === 0 ? 'middle' : 'start'}
                    >
                      {gridLabel(n, interval)}
                    </text>
                  </g>
                )
              })}
            {range && (
              <text
                x={clamp(x2, 15, width - 15)}
                y={clamp(y2 - 8, 14, height - 8)}
                className="axis-label"
              >
                {'xyz'[i]}
              </text>
            )}
          </g>
        )
      })}
    </>
  )
}
