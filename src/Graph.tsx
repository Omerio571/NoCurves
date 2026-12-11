import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { axisViews, cameraSettings, graphStyle } from './config/graph.ts'
import { useGraphMotion } from './graphMotion.ts'
import type { Plot } from './graphMotion.ts'
import { dragPrecisionOptions, readDragPrecision } from './config/dragPrecision.ts'
import type { DragPrecision } from './config/dragPrecision.ts'
import { changedDragCoordinates } from './coordinateSnap.ts'

import {
  dragOffsets,
  fitCamera,
  graphGesture,
  needsFraming,
  panCamera,
  projectPoint,
  rotateCamera,
  screenOrigin,
  zoomAt,
} from './graphCamera.ts'
import type { GraphSettings, Point } from './graphCamera.ts'
import { graphLocation, useGraphNavigation } from './useGraphNavigation.ts'
import { GraphGrid } from './GraphGrid.tsx'
import { layoutGraphPlots } from './graphPlotLayout.ts'

export type { GraphSettings } from './graphCamera.ts'
const defaultGraph = cameraSettings.defaultView
const { width, height } = graphStyle

export function Graph({
  plots,
  automatic,
  gridTransform,
  area,
  areaReference = false,
  showReferences = false,
  compareGrids = false,
  paused,
  speed,
  settings = defaultGraph,
  onSettings,
  onMove,
  dragPrecision,
  fitPlots,
  framingStep,
  stepPlots,
  annotation,
  playbackControls,
  hideReferenceLabels = false,
  suspended = false,
}: {
  plots: Plot[]
  automatic: number
  gridTransform: boolean
  area: boolean
  areaReference?: boolean
  showReferences?: boolean
  compareGrids?: boolean
  paused: boolean
  speed: number
  settings?: GraphSettings
  onSettings: (settings: GraphSettings) => void
  onMove?: (id: string, changes: (number | undefined)[]) => void
  fitPlots?: () => Plot[]
  framingStep?: string
  stepPlots?: Plot[]
  dragPrecision?: { value: DragPrecision; set: (value: DragPrecision) => void }
  annotation?: ReactNode
  playbackControls?: ReactNode
  hideReferenceLabels?: boolean
  suspended?: boolean
}) {
  const prefix = useId()
  const svg = useRef<SVGSVGElement>(null)
  const note = useRef<HTMLDivElement>(null)
  const drag = useRef<{
    pointerId: number
    kind: 'object' | 'pan' | 'rotate'
    plot?: Plot
    start: Point
    camera: GraphSettings
    vertical: boolean
    last: number[]
    moving: boolean
  } | null>(null)
  const navigation = useGraphNavigation(svg, settings, onSettings, drag, suspended)
  const { camera } = navigation
  const [viewportHeight, setViewportHeight] = useState(height)
  const [noteBounds, setNoteBounds] = useState<{ left: number; bottom: number }>()
  const hasAnnotation = Boolean(annotation)
  const viewportCenter: Point = [width / 2, viewportHeight / 2]

  useEffect(() => {
    const element = svg.current
    if (!element) return
    const noteElement = note.current
    const observer = new ResizeObserver(() => {
      const rect = element.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        const scale = width / rect.width
        setViewportHeight(rect.height * scale)
        if (noteElement) {
          const box = noteElement.getBoundingClientRect()
          setNoteBounds({
            left: (box.left - rect.left) * scale,
            bottom: (box.bottom - rect.top) * scale,
          })
        } else {
          setNoteBounds(undefined)
        }
      }
    })
    observer.observe(element)
    if (noteElement) observer.observe(noteElement)
    return () => observer.disconnect()
  }, [hasAnnotation])
  const { view, zoom } = camera
  const dimension = view || automatic
  const center = screenOrigin(camera)
  const [gesture, setGesture] = useState<'object' | 'pan' | 'rotate'>()
  const scene = useGraphMotion(plots, { immediate: gesture === 'object', paused, speed })
  const framed = useRef<string | undefined>(undefined)
  const point = (coords: number[]) => projectPoint(coords, camera, dimension)

  useEffect(() => {
    if (framingStep === undefined) {
      framed.current = undefined
      return
    }
    if (suspended || drag.current || (hasAnnotation && !noteBounds)) return
    const bounds = hasAnnotation ? noteBounds : undefined
    const key = [framingStep, dimension, viewportHeight, bounds?.left, bounds?.bottom].join(':')
    if (framed.current === key) return
    framed.current = key
    const current = navigation.current()
    const objects = stepPlots ?? plots
    if (needsFraming(objects, current, dimension, viewportHeight, bounds)) {
      navigation.animateTo(fitCamera(objects, current, dimension, viewportHeight, bounds), false)
    }
  }, [
    framingStep,
    stepPlots,
    plots,
    dimension,
    navigation,
    viewportHeight,
    hasAnnotation,
    noteBounds,
    suspended,
  ])

  function begin(event: PointerEvent<SVGElement>, plot?: Plot) {
    const kind = graphGesture(event.button, dimension, event.shiftKey, Boolean(plot?.id && onMove))
    if (drag.current || !kind) return
    event.preventDefault()
    svg.current?.focus({ preventScroll: true })
    svg.current?.setPointerCapture(event.pointerId)
    const startCamera = navigation.current()
    if (kind === 'object' && startCamera !== settings) navigation.commit(startCamera)
    drag.current = {
      pointerId: event.pointerId,
      kind,
      plot,
      camera: startCamera,
      start: graphLocation(svg.current, event.clientX, event.clientY),
      vertical: dimension === 3 && event.shiftKey && plot?.coords.length === 3,
      last: plot ? [...plot.coords] : [],
      moving: false,
    }
    if (kind !== 'object') setGesture(kind)
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const active = drag.current
    if (!active || active.pointerId !== event.pointerId) return
    const [x, y] = graphLocation(svg.current, event.clientX, event.clientY)
    const delta: Point = [x - active.start[0], y - active.start[1]]
    if (!active.moving && active.kind !== 'object' && Math.hypot(...delta) < 1) return
    if (!active.moving && active.kind === 'object') setGesture('object')
    if (!active.moving && active.kind !== 'object') navigation.beginManual()
    active.moving = true
    if (active.kind === 'pan') {
      navigation.display(panCamera(active.camera, delta))
      return
    }
    if (active.kind === 'rotate') {
      navigation.display(rotateCamera(active.camera, delta, viewportCenter))
      return
    }
    const plot = active.plot
    if (!plot?.id || !onMove) return
    const changes = changedDragCoordinates(
      plot.coords,
      dragOffsets(delta, active.camera, dimension, active.vertical),
      readDragPrecision(dragPrecision?.value),
      active.last,
    )
    if (changes.every((value) => value === undefined)) return
    changes.forEach((value, axis) => {
      if (value !== undefined) active.last[axis] = value
    })
    onMove(plot.id, changes)
  }

  function endDrag(event: PointerEvent<SVGSVGElement>) {
    const active = drag.current
    if (!active || active.pointerId !== event.pointerId) return
    drag.current = null
    setGesture(undefined)
    if (active.moving && active.kind !== 'object') navigation.commit(navigation.current())
  }

  function fitAll() {
    navigation.animateTo(
      fitCamera(
        fitPlots?.() ?? plots,
        navigation.current(),
        dimension,
        viewportHeight,
        hasAnnotation ? noteBounds : undefined,
      ),
      true,
    )
  }
  function viewFromAxis(angle: number, tilt: number) {
    if (drag.current) return
    const next = { ...navigation.current(), angle, tilt }
    navigation.animateTo(
      fitCamera(
        stepPlots ?? plots,
        next,
        3,
        viewportHeight,
        hasAnnotation ? noteBounds : undefined,
      ),
      true,
    )
  }
  function resetView() {
    navigation.animateTo({ ...defaultGraph, view }, true)
  }
  function zoomBy(factor: number) {
    const current = navigation.beginManual()
    navigation.commit(zoomAt(current, factor, viewportCenter))
  }
  function keyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey || drag.current) return
    const key = event.key.toLowerCase()
    if (!['f', 'home', '+', '=', '-', '−'].includes(key)) return
    event.preventDefault()
    if (key === 'f') fitAll()
    else if (key === 'home') resetView()
    else
      zoomBy(key === '+' || key === '=' ? cameraSettings.zoomFactor : 1 / cameraSettings.zoomFactor)
  }
  const shown = scene.filter((plot) => plot.role !== 'grid' && plot.coords.every(Number.isFinite))
  const laidOut = layoutGraphPlots(shown, point, hideReferenceLabels, viewportHeight)
  const markers = [
    ...new Map(
      laidOut.map(({ color, width }) => [
        color + width,
        { color, size: graphStyle.markerSize * (width / graphStyle.vectorWidth) },
      ]),
    ).entries(),
  ]
  const basis = scene.filter((plot) => plot.role === 'grid').map((plot) => plot.coords)
  function applyBasis(coords: number[]) {
    if (!basis.length) return coords
    return basis[0].map((_, axis) =>
      basis.reduce((sum, column, i) => sum + (coords[i] ?? 0) * column[axis], 0),
    )
  }
  return (
    <div className={playbackControls ? 'graph-frame graph-frame-with-playback' : 'graph-frame'}>
      {playbackControls && <div className="graph-playback-dock">{playbackControls}</div>}
      <div
        className={annotation ? 'graph graph-with-annotation' : 'graph'}
        style={{ '--graph-natural-height': (height / width) * 100 + '%' } as CSSProperties}
      >
        <div className="view-controls" aria-label="Graph dimensions">
          {[
            [0, 'Auto'],
            [1, '1D'],
            [2, '2D'],
            [3, '3D'],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={view === value}
              onClick={() => navigation.commit({ ...navigation.current(), view: Number(value) })}
            >
              {label}
            </button>
          ))}
          {dragPrecision && (
            <select
              className="drag-precision"
              aria-label="Drag precision"
              value={dragPrecision.value}
              onChange={(event) => dragPrecision.set(readDragPrecision(event.target.value))}
            >
              {dragPrecisionOptions.map(({ places, label }) => (
                <option key={places} value={places}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </div>
        <svg
          ref={svg}
          className={
            gesture === 'object'
              ? 'object-dragging'
              : 'camera-graph' + (gesture ? ' camera-dragging' : '')
          }
          tabIndex={0}
          onKeyDown={keyDown}
          onContextMenu={(event) => {
            if (dimension === 3) event.preventDefault()
          }}
          onAuxClick={(event) => {
            if (event.button === 1) event.preventDefault()
          }}
          viewBox={`0 0 ${width} ${viewportHeight}`}
          aria-label={dimension + 'D coordinate graph'}
          onPointerDown={(event) => begin(event)}
          onPointerMove={move}
          onLostPointerCapture={endDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <defs>
            {markers.map(([key, { color, size }], i) => (
              <marker
                key={key}
                id={prefix + i}
                markerWidth={size}
                markerHeight={size}
                viewBox="0 0 10 10"
                refX={graphStyle.markerTip}
                refY="4"
                orient="auto"
                markerUnits="userSpaceOnUse"
              >
                <path d={graphStyle.arrowhead} fill={color} />
              </marker>
            ))}
          </defs>
          <GraphGrid
            viewportHeight={viewportHeight}
            point={point}
            dimension={dimension}
            reference={gridTransform && showReferences}
            compareGrids={compareGrids}
            transformedPoint={
              gridTransform && basis.length > 1 ? (coords) => point(applyBasis(coords)) : undefined
            }
          />
          {dimension === 2 && (area || areaReference) && (
            <g>
              <polygon
                points={[
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                ]
                  .map((p) => point(p).join(','))
                  .join(' ')}
                fill={graphStyle.areaFill}
                stroke={graphStyle.areaStroke}
                strokeDasharray="4 3"
                opacity={areaReference ? graphStyle.referenceOpacity : graphStyle.activeOpacity}
              />
              {area && basis.length === 2 && (
                <polygon
                  points={[
                    [0, 0],
                    [1, 0],
                    [1, 1],
                    [0, 1],
                  ]
                    .map((p) => point(applyBasis(p)).join(','))
                    .join(' ')}
                  fill={graphStyle.resultColor}
                  fillOpacity={0.13}
                  stroke={graphStyle.resultColor}
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}
          {laidOut.map(
            ({ plot, x, y, startX, startY, baseX, baseY, endX, endY, color, width, length }) => {
              if (plot.role === 'checkpoint') return null
              const scalar = plot.scalar
              const outline = plot.role === 'outline'
              const guide = plot.role === 'guide' || outline
              const visibleArrow = length > 1
              return (
                <g
                  key={plot.name}
                  data-reference={plot.reference || undefined}
                  aria-label={guide ? undefined : plot.name + ' at ' + plot.coords.join(', ')}
                >
                  <g
                    opacity={
                      plot.reference ? graphStyle.referenceOpacity : graphStyle.activeOpacity
                    }
                  >
                    {plot.showOffset && (
                      <g stroke={plot.color} strokeDasharray="3 3" opacity="0.65">
                        <line x1={baseX} y1={baseY} x2={startX} y2={startY} />
                        <line x1={endX} y1={endY} x2={x} y2={y} />
                      </g>
                    )}
                    {!scalar && visibleArrow && (
                      <line
                        x1={startX}
                        y1={startY}
                        x2={x}
                        y2={y}
                        stroke={color}
                        strokeWidth={width}
                        strokeDasharray={plot.role === 'guide' ? '6 5' : undefined}
                        markerEnd={
                          outline
                            ? undefined
                            : `url(#${prefix + markers.findIndex(([key]) => key === color + width)})`
                        }
                      />
                    )}
                    {!guide && <circle cx={x} cy={y} r={scalar ? 6 : width} fill={color} />}
                  </g>
                  {plot.id && onMove && (
                    <circle
                      className="grip"
                      cx={x}
                      cy={y}
                      r={graphStyle.handleRadius}
                      fill="transparent"
                      onPointerDown={(event) => {
                        event.stopPropagation()
                        begin(event, plot)
                      }}
                    />
                  )}
                </g>
              )
            },
          )}
          <circle cx={center[0]} cy={center[1]} r="3" fill={graphStyle.originColor} />
          {laidOut.map(
            ({ plot, x, y, color }) =>
              plot.role === 'checkpoint' && (
                <circle
                  key={plot.name}
                  cx={x}
                  cy={y}
                  r={graphStyle.checkpointRadius}
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                />
              ),
          )}
          {laidOut.map(
            ({ plot, label, color }) =>
              label && (
                <text
                  key={plot.name}
                  x={label[0]}
                  y={label[1]}
                  className="plot-label"
                  fill={color}
                  opacity={plot.reference ? graphStyle.ghostLabelOpacity : graphStyle.activeOpacity}
                >
                  {plot.name}
                </text>
              ),
          )}
        </svg>
        {annotation && (
          <div className="graph-annotation" ref={note}>
            {annotation}
          </div>
        )}
        <div className="graph-help">
          {dimension === 3
            ? onMove
              ? 'Drag to pan · Right-drag to rotate · Drag tips to edit'
              : 'Drag to pan · Right-drag or Shift-drag to rotate'
            : onMove
              ? 'Drag empty space to pan · Drag tips to edit'
              : 'Drag to pan'}
        </div>
        <div className="graph-camera-controls" role="group" aria-label="Graph camera controls">
          {dimension === 3 && (
            <div className="axis-views" role="group" aria-label="Axis views">
              {axisViews.map(({ label, angle, tilt }) => (
                <button
                  key={label}
                  aria-label={`View from ${label}`}
                  aria-pressed={camera.angle === angle && camera.tilt === tilt}
                  title={`View from ${label}`}
                  onClick={() => viewFromAxis(angle, tilt)}
                >
                  {label.replace('+', '')}
                </button>
              ))}
            </div>
          )}
          <div className="zoom">
            <button
              aria-label="Zoom out"
              title="Zoom out (−)"
              disabled={zoom <= cameraSettings.minimumZoom}
              onClick={() => zoomBy(1 / cameraSettings.zoomFactor)}
            >
              −
            </button>
            <button aria-label="Fit All" title="Fit All (F)" onClick={fitAll}>
              Fit
            </button>
            <button aria-label="Reset view" title="Reset view (Home)" onClick={resetView}>
              ⌖
            </button>
            <button
              aria-label="Zoom in"
              title="Zoom in (+)"
              disabled={zoom >= cameraSettings.maximumZoom}
              onClick={() => zoomBy(cameraSettings.zoomFactor)}
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
