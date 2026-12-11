import assert from 'node:assert/strict'
import test from 'node:test'
import { axisViews, cameraSettings, graphStyle } from '../src/config/graph.ts'
import {
  dragOffsets,
  fitCamera,
  graphGesture,
  needsFraming,
  panCamera,
  projectPoint,
  rotateCamera,
  screenOrigin,
  viewportCenter,
  zoomAt,
} from '../src/graphCamera.ts'
import {
  mostVisiblePlane,
  gridInterval,
  gridLabel,
  gridValues,
  visibleAxis,
  visiblePlane,
} from '../src/graphGrid.ts'
import { changedDragCoordinates } from '../src/coordinateSnap.ts'
import { evaluate } from '../src/evaluation.ts'
import { makeGraphScene } from '../src/graphScene.ts'
import { constructionSteps } from '../src/vectorConstruction.ts'
import { animation, calculationStepDuration } from '../src/config/animation.ts'

const defaults = cameraSettings.defaultView

test('the 3D grid selects the most face-on coordinate plane as the camera orbits', () => {
  const grid = (angle, tilt, panX = 0) =>
    mostVisiblePlane((point) => projectPoint(point, { ...defaults, angle, tilt, panX }, 3))
  assert.deepEqual(grid(0, 1.3), [0, 1])
  assert.deepEqual(grid(0, 0.2), [0, 2])
  assert.deepEqual(grid(Math.PI / 2, 0.2), [1, 2])
  assert.deepEqual(grid(Math.PI / 2, 0.2, 4000), [1, 2])
})

test('middle drag always pans and rotation never takes over a left-dragged endpoint', () => {
  for (const dimension of [1, 2, 3]) {
    assert.equal(graphGesture(1, dimension, false, true), 'pan')
    assert.equal(graphGesture(0, dimension, false, false), 'pan')
    assert.equal(graphGesture(0, dimension, true, true), 'object')
  }
  assert.equal(graphGesture(2, 3, false, true), 'rotate')
  assert.equal(graphGesture(0, 3, true, false), 'rotate')
  assert.equal(graphGesture(2, 2, false, false), undefined)
})
function close(actual, expected) {
  assert.equal(actual.length, expected.length)
  actual.forEach((value, i) =>
    assert.ok(Math.abs(value - expected[i]) < 1e-7, `${actual} vs ${expected}`),
  )
}

test('all six axis views show the perpendicular grid and support dragging in that plane', () => {
  for (const { label, angle, tilt } of axisViews) {
    const camera = { ...defaults, angle, tilt }
    const depthAxis = 'XYZ'.indexOf(label[1])
    const plane = [0, 1, 2].filter((axis) => axis !== depthAxis)
    const project = (coords) => projectPoint(coords, camera, 3)
    const origin = project([])
    const depth = [0, 0, 0]
    depth[depthAxis] = 3
    close(project(depth), origin)
    assert.deepEqual(mostVisiblePlane(project), plane)
    for (const vertical of [false, true]) {
      const offset = dragOffsets([20, -10], camera, 3, vertical)
      close(project(offset), [origin[0] + (vertical && depthAxis !== 2 ? 0 : 20), origin[1] - 10])
    }
    const rotated = rotateCamera(camera, [20, tilt > 0 ? -15 : 15])
    assert.notEqual(rotated.tilt, tilt)
    assert.ok(screenOrigin(rotated).every(Number.isFinite))
  }
})

test('cursor-anchored zoom and panning work independently of object coordinates in every view', () => {
  const coords = [-2, 3, 4]
  for (const dimension of [1, 2, 3]) {
    const camera = panCamera(defaults, [-100, 70])
    const anchor = projectPoint(coords, camera, dimension)
    const zoomed = zoomAt(camera, 2, anchor)
    close(projectPoint(coords, zoomed, dimension), anchor)
    close(projectPoint(coords, zoomAt(zoomed, 0.5, anchor), dimension), anchor)
    close(projectPoint(coords, panCamera(camera, [12, -24]), dimension), [
      anchor[0] + 12,
      anchor[1] - 24,
    ])
    const max = zoomAt(camera, 1e12, anchor)
    assert.equal(max.zoom, cameraSettings.maximumZoom)
    close(projectPoint(coords, max, dimension), anchor)
  }
  assert.deepEqual(coords, [-2, 3, 4])
})

test('3D rotation preserves the viewed ground pivot and drag constraints use the current zoom', () => {
  const camera = { ...panCamera(defaults, [300, -90]), zoom: 4 }
  const origin = screenOrigin(camera)
  const pivot = dragOffsets(
    [viewportCenter[0] - origin[0], viewportCenter[1] - origin[1]],
    camera,
    3,
    false,
  )
  close(projectPoint(pivot, rotateCamera(camera, [85, 20]), 3), viewportCenter)
  const start = [1, 2, 3]
  const target = [1.52, 1.39, 3]
  const a = projectPoint(start, camera, 3),
    b = projectPoint(target, camera, 3)
  const ground = dragOffsets([b[0] - a[0], b[1] - a[1]], camera, 3, false)
  assert.deepEqual(changedDragCoordinates(start, ground, 1, start), [1.5, 1.4, undefined])
  const z = projectPoint([1, 2, 3.25], camera, 3)
  const vertical = dragOffsets([z[0] - a[0], z[1] - a[1]], camera, 3, true)
  assert.deepEqual(changedDragCoordinates(start, vertical, 2, start), [undefined, undefined, 3.25])
})

test('Fit All frames complete arrows and ignores infinite construction lines', () => {
  const plots = [
    { coords: [-25, 12, 3] },
    { coords: [7, -30, 12], start: [40, 20, -7] },
    { coords: [10000, 0], fit: false },
    { coords: [10000, 10000], role: 'grid' },
  ]
  for (const dimension of [1, 2, 3]) {
    assert.equal(needsFraming(plots, defaults, dimension), true)
    const fitted = fitCamera(plots, defaults, dimension)
    assert.equal(needsFraming(plots, fitted, dimension), false)
    assert.equal(fitted.angle, defaults.angle)
    assert.equal(fitted.tilt, defaults.tilt)
  }
  const farPoints = [
    { coords: [9000, 0], scalar: true },
    { coords: [9010, 0], scalar: true },
  ]
  assert.ok(fitCamera(farPoints, defaults, 1).zoom > 1)
})

test('axis-aligned fitting frames each projection and preserves the view on empty graphs', () => {
  const objects = [{ coords: [80, -5, 1] }, { coords: [-32, 13, 45] }]
  for (const { angle, tilt } of axisViews) {
    const axisView = { ...defaults, angle, tilt, view: 3, panX: 5000, zoom: 4 }
    const fitted = fitCamera(objects, axisView, 3, 620)
    assert.equal(needsFraming(objects, fitted, 3, 620), false)
    for (const camera of [fitted, fitCamera([], axisView, 3, 620)]) {
      assert.equal(camera.angle, angle)
      assert.equal(camera.tilt, tilt)
    }
  }
})

test('step framing responds to growing geometry and clears the explanation box', () => {
  const annotation = { left: 470, bottom: 190 }
  const firstStep = [{ coords: [2, 2] }]
  const laterStep = [{ coords: [8, 7] }, { coords: [-4, -6] }]
  assert.equal(needsFraming(firstStep, defaults, 2, 450, annotation), false)
  assert.equal(needsFraming([{ coords: [6, 4] }], defaults, 2, 450), false)
  assert.equal(needsFraming([{ coords: [6, 4] }], defaults, 2, 450, annotation), true)
  assert.equal(needsFraming(laterStep, defaults, 2, 450, annotation), true)
  const fitted = fitCamera(laterStep, defaults, 2, 450, annotation)
  assert.ok(fitted.zoom < defaults.zoom)
  assert.equal(needsFraming(laterStep, fitted, 2, 450, annotation), false)
})

test('adaptive grid uses readable 1-2-5 steps, clips axes and avoids runaway rendering', () => {
  assert.deepEqual(
    [42000, 21000, 8400, 4200, 42, 4.2, 0.42].map((scale) => gridInterval(scale)),
    [0.001, 0.002, 0.005, 0.01, 1, 10, 100],
  )
  assert.deepEqual(gridValues([-2.8, 3.2], 2), [-2, 0, 2])
  assert.equal(gridLabel(0.1 + 0.2, 0.1), '0.3')
  assert.equal(gridLabel(-0, 0.001), '0.000')
  assert.ok(gridValues([-1e8, 1e8], 1).length <= cameraSettings.gridMaxTicks + 1)
  assert.equal(visibleAxis([10, -5], [11, -5]), null)
  const plane = visiblePlane([200, 100], [201, 100], [200, 99])
  assert.deepEqual(plane.x, [-200, graphStyle.width - 200])
  assert.deepEqual(plane.y, [100 - graphStyle.height, 100])
  assert.equal(visiblePlane([0, 0], [1, 0], [2, 0]), null)
})

test('fitting all calculation steps keeps originals, component arrows and the resulting vector in frame', () => {
  const vector = (name, cells) => ({
    id: name,
    name,
    kind: 'vector',
    cells: cells.map((value) => [String(value)]),
  })
  const objects = [vector('u', [21, -8]), vector('v', [12, -7])]
  const equation = { name: 'w', op: 'add', a: 'u', b: 'v' }
  const { values, calculations } = evaluate(objects, [equation])
  const steps = constructionSteps(equation, calculations.get('w'), 'components')
  const plots = steps.flatMap(
    (step) => makeGraphScene(objects, values, equation, step, 'components', true).fit,
  )
  assert.ok(plots.some((plot) => plot.reference && plot.name === 'u'))
  assert.ok(plots.some((plot) => plot.name === 'Sum x'))
  assert.ok(plots.some((plot) => plot.name === 'w'))
  assert.equal(needsFraming(plots, fitCamera(plots, defaults, 2), 2), false)
})

test('component steps reveal axes in sequence and hold playback through the last reveal', () => {
  const objects = [
    { id: 'u', name: 'u', kind: 'vector', cells: [['1'], ['2'], ['3']] },
    { id: 'v', name: 'v', kind: 'vector', cells: [['4'], ['5'], ['6']] },
  ]
  const equation = { name: 'w', op: 'add', a: 'u', b: 'v' }
  const { values, calculations } = evaluate(objects, [equation])
  const steps = constructionSteps(equation, calculations.get('w'), 'components')
  const step = steps.find(({ visual }) => visual?.kind === 'decompose')
  const scene = makeGraphScene(objects, values, equation, step, 'components', true)
  assert.deepEqual(
    scene.motion.filter(({ name }) => /^u [xyz]$/.test(name)).map(({ delay }) => delay),
    [0, animation.componentInterval, 2 * animation.componentInterval],
  )
  assert.ok(calculationStepDuration(step) >= 2 * animation.componentInterval + animation.draw)
  assert.equal(calculationStepDuration({ text: 'Unstaggered' }), animation.stepInterval)
})
