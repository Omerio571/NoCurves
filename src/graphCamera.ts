import { cameraSettings, graphStyle } from './config/graph.ts'

export type Point = [number, number]
export type GraphSettings = {
  view: number
  zoom: number
  angle: number
  tilt: number
  panX?: number
  panY?: number
  manualCamera?: boolean
}

const { width, height, origin, unit } = graphStyle
export const viewportCenter: Point = [width / 2, height / 2]
const defaultOrigin: Point = [width * origin[0], height * origin[1]]
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function graphGesture(button: number, dimension: number, shift: boolean, endpoint: boolean) {
  if (button === 1) return 'pan'
  if (button === 2) return dimension === 3 ? 'rotate' : undefined
  if (button !== 0) return
  if (endpoint) return 'object'
  return dimension === 3 && shift ? 'rotate' : 'pan'
}

export function screenOrigin(camera: GraphSettings): Point {
  return [defaultOrigin[0] + (camera.panX ?? 0), defaultOrigin[1] + (camera.panY ?? 0)]
}

export function projectPoint(coords: number[], camera: GraphSettings, dimension: number): Point {
  const [x = 0, y = 0, z = 0] = coords
  const [cx, cy] = screenOrigin(camera)
  const scale = unit * camera.zoom
  if (dimension < 3) return [cx + x * scale, cy - (dimension === 1 ? 0 : y * scale)]
  const { angle, tilt } = camera
  const ground = Math.sin(angle) * x + Math.cos(angle) * y
  return [
    cx + (Math.cos(angle) * x - Math.sin(angle) * y) * scale,
    cy - (ground * Math.sin(tilt) + z * Math.cos(tilt)) * scale,
  ]
}

export function zoomAt(camera: GraphSettings, factor: number, anchor: Point): GraphSettings {
  const zoom = clamp(camera.zoom * factor, cameraSettings.minimumZoom, cameraSettings.maximumZoom)
  if (zoom === camera.zoom) return camera
  const [cx, cy] = screenOrigin(camera)
  const ratio = zoom / camera.zoom
  return {
    ...camera,
    zoom,
    panX: anchor[0] - (anchor[0] - cx) * ratio - defaultOrigin[0],
    panY: anchor[1] - (anchor[1] - cy) * ratio - defaultOrigin[1],
  }
}

export function panCamera(camera: GraphSettings, [dx, dy]: Point): GraphSettings {
  return {
    ...camera,
    panX: (camera.panX ?? 0) + dx * cameraSettings.panSensitivity,
    panY: (camera.panY ?? 0) + dy * cameraSettings.panSensitivity,
  }
}

export function rotateCamera(
  camera: GraphSettings,
  [dx, dy]: Point,
  center: Point = viewportCenter,
): GraphSettings {
  const next = {
    ...camera,
    angle: camera.angle + dx / cameraSettings.rotationSensitivity,
    tilt: clamp(
      camera.tilt + dy / cameraSettings.tiltSensitivity,
      cameraSettings.minimumTilt,
      cameraSettings.maximumTilt,
    ),
  }
  const [cx, cy] = screenOrigin(camera)
  const pivot = dragOffsets([center[0] - cx, center[1] - cy], camera, 3, false)
  const [x, y] = projectPoint(pivot, next, 3)
  return {
    ...next,
    panX: (next.panX ?? 0) + center[0] - x,
    panY: (next.panY ?? 0) + center[1] - y,
  }
}

export function dragOffsets(
  [dx, dy]: Point,
  camera: GraphSettings,
  dimension: number,
  vertical: boolean,
): number[] {
  const scale = unit * camera.zoom
  if (dimension === 1) return [dx / scale]
  if (dimension === 2) return [dx / scale, -dy / scale]
  const sinTilt = Math.sin(camera.tilt)
  const cosTilt = Math.cos(camera.tilt)
  if (vertical && Math.abs(cosTilt) > 1e-8) return [0, 0, -dy / (scale * cosTilt)]
  const right = dx / scale
  const up = -dy / scale
  // Near a side view, XY is edge-on. Drag in the screen plane to keep
  // the visible axes editable without amplifying movement along depth.
  const sideView = Math.abs(camera.tilt) < cameraSettings.sideDragThreshold
  const ground = sideView ? up * sinTilt : up / sinTilt
  return [
    right * Math.cos(camera.angle) + ground * Math.sin(camera.angle),
    -right * Math.sin(camera.angle) + ground * Math.cos(camera.angle),
    ...(sideView ? [up * cosTilt] : []),
  ]
}

type FitObject = {
  coords: number[]
  start?: number[]
  role?: string
  fit?: boolean
  scalar?: boolean
}

function fitPoints(objects: FitObject[]) {
  return objects
    .filter((item) => item.role !== 'grid' && item.fit !== false)
    .flatMap((item) =>
      item.scalar && !item.start ? [item.coords] : [item.coords, item.start ?? [0, 0, 0]],
    )
    .filter((point) => point.every(Number.isFinite))
}

export function needsFraming(
  objects: FitObject[],
  camera: GraphSettings,
  dimension: number,
  viewportHeight = height,
) {
  const padding = cameraSettings.guidedPadding
  return fitPoints(objects).some((point) => {
    const [x, y] = projectPoint(point, camera, dimension)
    return x < padding || x > width - padding || y < padding || y > viewportHeight - padding
  })
}

export function fitCamera(
  objects: FitObject[],
  camera: GraphSettings,
  dimension: number,
  viewportHeight = height,
): GraphSettings {
  const points = fitPoints(objects)
  if (!points.length) return { ...cameraSettings.defaultView, view: camera.view }
  const unzoomed = { ...camera, zoom: 1, panX: 0, panY: 0 }
  const projected = points.map((point) => projectPoint(point, unzoomed, dimension))
  const xs = projected.map(([x]) => x),
    ys = projected.map(([, y]) => y)
  const [left, right, top, bottom] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ]
  const padding = cameraSettings.fitPadding
  const zoom = clamp(
    Math.min(
      (width - 2 * padding) / Math.max(right - left, unit),
      (viewportHeight - 2 * padding) / Math.max(bottom - top, unit),
    ),
    cameraSettings.minimumZoom,
    cameraSettings.maximumZoom,
  )
  return {
    ...camera,
    zoom,
    panX: viewportCenter[0] - defaultOrigin[0] - ((left + right) / 2 - defaultOrigin[0]) * zoom,
    panY: viewportHeight / 2 - defaultOrigin[1] - ((top + bottom) / 2 - defaultOrigin[1]) * zoom,
  }
}
