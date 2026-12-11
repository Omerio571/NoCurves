import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { animation } from './config/animation.ts'
import { cameraSettings, graphStyle } from './config/graph.ts'
import { zoomAt } from './graphCamera.ts'
import type { GraphSettings, Point } from './graphCamera.ts'

export function graphLocation(svg: SVGSVGElement | null, clientX: number, clientY: number): Point {
  const matrix = svg?.getScreenCTM()?.inverse()
  const point = new DOMPoint(clientX, clientY)
  const mapped = matrix ? point.matrixTransform(matrix) : point
  return [mapped.x, mapped.y]
}

export function useGraphNavigation(
  svg: RefObject<SVGSVGElement | null>,
  settings: GraphSettings,
  onSettings: (settings: GraphSettings) => void,
  dragging: RefObject<unknown>,
  suspended = false,
) {
  const [preview, setPreview] = useState<GraphSettings | null>(null)
  const live = useRef<GraphSettings | null>(null)
  const committed = useRef(settings)
  const save = useRef(onSettings)
  const frame = useRef<number | undefined>(undefined)
  const settle = useRef<number | undefined>(undefined)
  const wheel = useRef<GraphSettings | null>(null)
  const manual = useRef(Boolean(settings.manualCamera))

  useLayoutEffect(() => {
    committed.current = settings
    save.current = onSettings
    if (settings.manualCamera) manual.current = true
  }, [settings, onSettings])

  const current = useCallback(() => live.current ?? committed.current, [])
  const stop = useCallback(() => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current)
    if (settle.current !== undefined) window.clearTimeout(settle.current)
    frame.current = undefined
    settle.current = undefined
    wheel.current = null
  }, [])
  const display = useCallback((camera: GraphSettings) => {
    live.current = camera
    setPreview(camera)
  }, [])
  const commit = useCallback(
    (camera: GraphSettings) => {
      stop()
      const next = { ...camera, manualCamera: manual.current }
      live.current = null
      committed.current = next
      save.current(next)
      setPreview(null)
    },
    [stop],
  )

  function beginManual() {
    const camera = current()
    stop()
    manual.current = true
    display(camera)
    return camera
  }

  function animateTo(target: GraphSettings, byStudent: boolean) {
    const start = byStudent ? beginManual() : current()
    stop()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commit(target)
      return
    }
    const began = performance.now()
    const mix = (a: number, b: number, t: number) => a + (b - a) * t
    const deltaAngle = target.angle - start.angle
    const turn = Math.atan2(Math.sin(deltaAngle), Math.cos(deltaAngle))
    function update(now: number) {
      const progress = Math.min(1, (now - began) / cameraSettings.animationMs)
      if (progress === 1) {
        commit(target)
        return
      }
      const t = animation.ease(progress)
      display({
        ...target,
        zoom: mix(start.zoom, target.zoom, t),
        panX: mix(start.panX ?? 0, target.panX ?? 0, t),
        panY: mix(start.panY ?? 0, target.panY ?? 0, t),
        angle: start.angle + turn * t,
        tilt: mix(start.tilt, target.tilt, t),
      })
      frame.current = requestAnimationFrame(update)
    }
    frame.current = requestAnimationFrame(update)
  }

  useEffect(() => {
    const surface = svg.current
    if (!surface || suspended) return
    function scroll(event: WheelEvent) {
      event.preventDefault()
      if (dragging.current) return
      const initial = wheel.current ?? current()
      if (!wheel.current) stop()
      manual.current = true
      const units =
        event.deltaMode === 1
          ? cameraSettings.wheelLinePixels
          : event.deltaMode === 2
            ? graphStyle.height
            : 1
      const delta = Math.max(
        -cameraSettings.wheelMaxDelta,
        Math.min(cameraSettings.wheelMaxDelta, event.deltaY * units),
      )
      wheel.current = zoomAt(
        initial,
        Math.exp(-delta * cameraSettings.wheelSensitivity),
        graphLocation(surface, event.clientX, event.clientY),
      )
      if (frame.current === undefined) {
        let previous = performance.now()
        function animate(now: number) {
          const target = wheel.current
          if (!target) return
          const source = current()
          const blend = 1 - Math.exp(-Math.max(0, now - previous) / cameraSettings.wheelSmoothingMs)
          previous = now
          display({
            ...target,
            zoom: source.zoom + (target.zoom - source.zoom) * blend,
            panX: (source.panX ?? 0) + ((target.panX ?? 0) - (source.panX ?? 0)) * blend,
            panY: (source.panY ?? 0) + ((target.panY ?? 0) - (source.panY ?? 0)) * blend,
          })
          frame.current = requestAnimationFrame(animate)
        }
        frame.current = requestAnimationFrame(animate)
      }
      if (settle.current !== undefined) window.clearTimeout(settle.current)
      settle.current = window.setTimeout(
        () => commit(wheel.current ?? current()),
        cameraSettings.wheelSettleMs,
      )
    }
    surface.addEventListener('wheel', scroll, { passive: false })
    return () => {
      surface.removeEventListener('wheel', scroll)
      stop()
    }
  }, [svg, current, commit, display, stop, dragging, suspended])

  return { camera: preview ?? settings, current, commit, beginManual, display, animateTo, manual }
}
