import { equationSteps } from '../calculationSteps.ts'
import type { ConstructionMethod } from '../vectorConstruction.ts'
import { evaluate } from '../evaluation.ts'
import type { Equation, Step } from '../mathObjects.ts'
import type { Question } from './model.ts'

type Frame = {
  step: Step
  equation?: Equation
  highlight?: string[]
  construction?: ConstructionMethod
  holdMs?: number
}

function writtenAnswer(question: Question) {
  const cells = question.expected?.cells
  if (!cells) return undefined
  switch (question.format) {
    case 'Vector':
      return '(' + cells.flat().join(', ') + ')'
    case 'Eigenvector':
      return cells[0].map((_, i) => '(' + cells.map((row) => row[i]).join(', ') + ')').join(', ')
    case 'Unordered set':
      return '{' + cells.flat().join(', ') + '}'
    case 'Basis':
    case 'Matrix':
      return cells.map((row) => '[' + row.join('  ') + ']').join('  ')
    default:
      return cells[0][0]
  }
}

export function makeDemonstration(question: Question, method: ConstructionMethod = 'components') {
  const evaluation = evaluate(question.givens, question.equations)
  const frames: Frame[] = []
  function calculate(
    name: string,
    highlight?: string[],
    construction?: ConstructionMethod,
    holdMs?: number,
  ) {
    const equation = question.equations.find((item) => item.name === name)
    if (!equation) return
    const calculation = evaluation.calculations.get(name)
    const steps = calculation
      ? equationSteps(equation, calculation, construction ?? method)
      : [{ text: evaluation.errors.get(name) ?? 'Check the given values for this calculation.' }]
    for (const step of steps)
      frames.push({
        step,
        equation,
        highlight: highlight ?? [equation.a, equation.b],
        construction,
        holdMs,
      })
  }
  if (question.steps.length) {
    for (const cue of question.steps) {
      if (cue.text || cue.formula) {
        const previous = frames.at(-1)
        const current = question.equations.find((item) => item.name === cue.equation)
        frames.push({
          step: {
            text: cue.text,
            formula: cue.formula,
            stage: current ? 'inputs' : previous?.step.stage,
          },
          equation: current ?? previous?.equation,
          highlight: cue.highlight,
          construction: cue.construction,
          holdMs: cue.holdMs,
        })
      }
      if (cue.equation) calculate(cue.equation, cue.highlight, cue.construction, cue.holdMs)
    }
  } else {
    for (const equation of question.equations) calculate(equation.name)
  }
  if (question.type === 'Multiple choice')
    question.choices?.forEach((choice, index) => {
      if (choice.explanation.trim())
        frames.push({
          step: {
            text:
              choice.text +
              (question.correct === undefined
                ? '. '
                : index === question.correct
                  ? ' is correct. '
                  : ' is incorrect. ') +
              choice.explanation,
          },
        })
    })
  const final =
    question.type === 'Written'
      ? writtenAnswer(question)
      : question.correct === undefined
        ? undefined
        : question.type === 'True or false'
          ? ['True', 'False'][question.correct]
          : question.choices?.[question.correct]?.text
  const previous = frames.at(-1)
  if (
    final &&
    previous?.step.formula !== final &&
    (question.type !== 'True or false' || !question.steps.length)
  ) {
    frames.push({
      equation: previous?.equation,
      step: {
        text: 'The expected answer is shown below.',
        formula: final,
        stage: previous?.step.stage,
      },
    })
  }
  return { ...evaluation, frames }
}
