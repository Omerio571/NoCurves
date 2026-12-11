import assert from 'node:assert/strict'
import test from 'node:test'
import { constrainTutorPosition, resizeTutorFromCorner } from '../src/tutorPosition.ts'

test('floating tutor stays within the viewport after a drag or resize', () => {
  const size = { width: 360, height: 200 }
  const desktop = { width: 1200, height: 800 }
  assert.deepEqual(constrainTutorPosition({ x: 100, y: 200 }, desktop, size), { x: 100, y: 200 })
  assert.deepEqual(constrainTutorPosition({ x: -80, y: 900 }, desktop, size), { x: 0, y: 600 })
  assert.deepEqual(constrainTutorPosition({ x: 800, y: 500 }, { width: 375, height: 400 }, size), {
    x: 15,
    y: 200,
  })
  assert.deepEqual(constrainTutorPosition({ x: 23, y: 44 }, { width: 200, height: 100 }, size), {
    x: 0,
    y: 0,
  })
})

test('resizing keeps the lower-right corner anchored and fits inside the screen', () => {
  assert.deepEqual(resizeTutorFromCorner({ x: 700, y: 400 }, { width: 500, height: 260 }), {
    position: { x: 200, y: 140 },
    size: { width: 500, height: 260 },
  })
  assert.deepEqual(resizeTutorFromCorner({ x: 700, y: 400 }, { width: 900, height: 40 }), {
    position: { x: 0, y: 270 },
    size: { width: 700, height: 130 },
  })
})
