import assert from 'node:assert/strict'
import test from 'node:test'
import { makeGraphScene } from '../src/graphScene.ts'
import { lessonExampleObjects, lessons } from '../src/lessons.ts'
import { evaluate } from '../src/math.ts'
import { constructionSteps } from '../src/vectorConstruction.ts'

test('worked examples calculate and visualize the intended signed moves and vector cancellation', () => {
  const expected = {
    coordinates: [['3'], ['-1/2']],
    vectors: [
      ['4', '5'],
      ['2', '0'],
    ],
  }
  for (const lesson of lessons) {
    const [minutes, seconds] = lesson.video.duration.split(':').map(Number)
    assert.ok(minutes * 60 + seconds >= 300 && minutes * 60 + seconds <= 600)
    assert.match(lesson.video.url, /^https:\/\//)
    assert.ok(lesson.examples.length >= 1 && lesson.examples.length <= 3)
    for (const [index, example] of lesson.examples.entries()) {
      const objects = lessonExampleObjects(lesson.objects, example)
      const result = evaluate(objects, lesson.equations)
      assert.equal(result.errors.size, 0)
      const equation = lesson.equations[0]
      const calculation = result.calculations.get(equation.name)
      const method = example.construction ?? 'components'
      assert.deepEqual(calculation.value.cells.flat().map(String), expected[lesson.id][index])
      const steps = constructionSteps(equation, calculation, method)
      const scene = makeGraphScene(objects, result.values, equation, steps.at(-1), method, true)
      assert.ok(scene.plots.some((item) => item.name === equation.name))
      assert.equal(scene.dimension, lesson.id === 'coordinates' ? 1 : 2)
      assert.notEqual(objects[0].cells[0], lesson.objects[0].cells[0])
    }
  }
})
