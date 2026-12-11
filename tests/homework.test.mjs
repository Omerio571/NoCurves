import assert from 'node:assert/strict'
import test from 'node:test'
import { vectorAdditionQuestions } from '../src/homework/vectorAddition.ts'
import { answerShape } from '../src/homework/model.ts'
import { equivalentAnswer, grade } from '../src/homework/validation.ts'
import { makeDemonstration } from '../src/homework/demonstration.ts'
import { exportQuestion, importQuestion, isQuestion } from '../src/homework/transfer.ts'

test('the original Vector Addition set has 10 written, 5 multiple choice and 5 true or false questions', () => {
  assert.equal(new Set(vectorAdditionQuestions.map((question) => question.id)).size, 20)
  assert.deepEqual(
    Object.fromEntries(
      ['Written', 'Multiple choice', 'True or false'].map((type) => [
        type,
        vectorAdditionQuestions.filter((question) => question.type === type).length,
      ]),
    ),
    { Written: 10, 'Multiple choice': 5, 'True or false': 5 },
  )
  for (const question of vectorAdditionQuestions) {
    assert.equal(isQuestion(question), true, question.id)
    const demo = makeDemonstration(question)
    assert.equal(demo.errors.size, 0, question.id)
    assert.ok(demo.frames.length >= 5, question.id)
    if (question.type === 'Written') {
      const result = demo.values.get(question.equations.at(-1).name)
      assert.deepEqual(
        result.cells.map((row) => row.map(String)),
        question.expected.cells,
        question.id,
      )
      assert.equal(
        grade(
          question,
          result.cells.map((row) => row.map(String)),
        ),
        'correct',
      )
    } else {
      assert.equal(grade(question, question.correct), 'correct')
      assert.equal(grade(question, question.correct === 0 ? 1 : 0), 'incorrect')
      if (question.type === 'Multiple choice')
        for (const choice of question.choices)
          assert.ok(demo.frames.some((frame) => frame.step.text.includes(choice.explanation)))
    }
  }
})

test('conceptual answers agree with their numerical examples or counterexamples', () => {
  const expected = {
    m1: [['-2', '2']],
    m2: [['1', '3']],
    m3: [['0', '0']],
    m4: [['3', '3']],
    m5: [['1', '7']],
    t1: [
      ['3', '2'],
      ['3', '2'],
    ],
    t2: [['-2', '3']],
    t3: [['0', '0']],
    t4: [['2', '0']],
    t5: [
      ['-4', '2'],
      ['3', '0'],
      ['-1', '2'],
      ['-4', '2'],
    ],
  }
  for (const question of vectorAdditionQuestions.filter((item) => item.type !== 'Written')) {
    const demo = makeDemonstration(question)
    const results = question.equations.map((eq) =>
      demo.values.get(eq.name).cells.flat().map(String),
    )
    assert.deepEqual(results, expected[question.id.split('-').at(-1)], question.id)
  }
})

test('grading accepts fractions, decimal approximations, unordered sets and equivalent spans', () => {
  assert.equal(equivalentAnswer('Vector', [['2/4'], ['0.333333']], [['1/2'], ['1/3']]), true)
  assert.equal(
    equivalentAnswer(
      'Matrix',
      [
        ['2/4', '0'],
        ['1+1', '3'],
      ],
      [
        ['1/2', '0'],
        ['2', '3'],
      ],
    ),
    true,
  )
  assert.equal(equivalentAnswer('Unordered set', [['3', '1/2', '3']], [['0.5', '3']]), true)
  assert.equal(equivalentAnswer('Unordered set', [['3', '4']], [['3']]), false)
  assert.equal(
    equivalentAnswer(
      'Basis',
      [
        ['1', '1'],
        ['1', '-1'],
        ['0', '0'],
      ],
      [
        ['0', '1'],
        ['1', '0'],
        ['0', '0'],
      ],
    ),
    true,
  )
  assert.equal(
    equivalentAnswer(
      'Basis',
      [
        ['1', '2'],
        ['0', '0'],
      ],
      [
        ['1', '0'],
        ['0', '1'],
      ],
    ),
    false,
  )
  assert.equal(equivalentAnswer('Eigenvector', [['-4'], ['2']], [['2'], ['-1']]), true)
  assert.equal(equivalentAnswer('Eigenvector', [['0'], ['0']], [['2'], ['-1']]), false)
  assert.equal(
    equivalentAnswer(
      'Eigenvector',
      [['2'], ['3'], ['0']],
      [
        ['1', '0'],
        ['0', '1'],
        ['0', '0'],
      ],
    ),
    true,
  )
  assert.equal(
    equivalentAnswer(
      'Eigenvector',
      [['2'], ['3'], ['1']],
      [
        ['1', '0'],
        ['0', '1'],
        ['0', '0'],
      ],
    ),
    false,
  )
})

test('custom homework keeps optional grading, shapes, and import data independent of progress', () => {
  const source = {
    ...vectorAdditionQuestions[0],
    id: 'custom',
    format: 'Number or expression',
    expected: { cells: [['√(2)']] },
  }
  assert.equal(grade(source, [['1.414214']]), 'correct')
  assert.equal(grade({ ...source, expected: undefined }, [['1']]), 'ungraded')
  assert.equal(grade(source, [['1/0']]), 'invalid')
  const imported = importQuestion(exportQuestion(source))
  assert.notEqual(imported.id, source.id)
  assert.deepEqual({ ...imported, id: source.id }, source)
  assert.deepEqual(
    answerShape({
      ...source,
      format: 'Eigenvector',
      expected: {
        cells: [
          ['1', '0'],
          ['0', '1'],
        ],
      },
    }),
    [[''], ['']],
  )
  assert.throws(() => importQuestion('{}'), /valid givens/)
  assert.throws(
    () =>
      importQuestion(
        exportQuestion({ ...source, steps: [{ text: 'Broken link', equation: 'absent' }] }),
      ),
    /demonstration steps/,
  )
})
