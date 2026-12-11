import { animation } from './config/animation.ts'
import { graphStyle } from './config/graph.ts'
import type { Plot } from './graphMotion.ts'
import type { Equation, ObjectEntry, Step, Value } from './mathObjects.ts'
import { rotationForBasis } from './rotationMotion.ts'
import { scalarApproximation } from './scalarExpressions.ts'
import type { ConstructionMethod } from './vectorConstruction.ts'
import { vectorComponentPlots } from './componentScene.ts'

function toPlot(name: string, value: Value, color: string, id?: string): Plot[] {
  if (value.kind === 'matrix') return []
  if (value.exact?.type === 'expression') {
    const coordinate = scalarApproximation(value)
    return coordinate !== undefined && Number.isFinite(coordinate)
      ? [{ name, color, id, coords: [coordinate], scalar: true }]
      : []
  }
  const root = value.exact ? Math.sqrt(value.exact.radicand.toNumber()) : 1
  const coords =
    value.exact?.type === 'root' ? [root] : value.cells.map((row) => row[0].toNumber() / root)
  return coords.every(Number.isFinite)
    ? [{ name, color, id, scalar: value.kind === 'scalar', coords }]
    : []
}

export function makeGraphScene(
  objects: ObjectEntry[],
  values: Map<string, Value>,
  equation: Equation | undefined,
  step: Step | undefined,
  method: ConstructionMethod,
  instructional = false,
) {
  const { objectColors, resultColor } = graphStyle
  const plots = objects.flatMap((object, i) => {
    const value = values.get(object.name)
    return value ? toPlot(object.name, value, objectColors[i % objectColors.length], object.id) : []
  })
  const showResult = step?.stage === 'result'
  const matrixName =
    equation?.a ?? objects.find((item) => item.kind === 'matrix' && values.has(item.name))?.name
  const matrix =
    values.get(matrixName ?? '') ??
    (equation?.op === 'expression' ? undefined : step?.operands?.[0])
  const basis =
    matrix?.kind === 'matrix'
      ? matrix.cells[0].map((_, i) => matrix.cells.map((row) => row[i].toNumber()))
      : []
  const validBasis = basis.length > 0 && basis.flat().every(Number.isFinite)
  const squareBasis = validBasis && basis.length > 1 && basis.length === basis[0].length
  const transform = equation?.op === 'multiply' && squareBasis
  const determinantArea = equation?.op === 'determinant' && squareBasis && basis.length === 2
  const area = determinantArea && showResult
  const rotation = validBasis ? rotationForBasis(basis, showResult) : undefined
  if (validBasis && (!equation || equation.op === 'determinant' || transform)) {
    basis.forEach((coords, i) => {
      const identity = coords.map((_, j) => Number(i === j))
      plots.push({
        name: matrixName + ' e' + '₁₂₃'[i],
        coords: transform && !showResult ? identity : coords,
        enterFrom: transform ? identity : undefined,
        duration: transform ? animation.transform : undefined,
        rotation,
        color: objectColors[(i + 2) % objectColors.length],
      })
    })
  }

  if (equation) {
    for (const [index, name] of [equation.a, equation.b].entries()) {
      const value =
        values.get(name) ?? (equation.op === 'expression' ? undefined : step?.operands?.[index])
      if (value && !plots.some((item) => item.name === name))
        plots.push(...toPlot(name, value, objectColors[3]))
    }
  }

  const a = plots.find((item) => item.name === equation?.a)
  const b = plots.find((item) => item.name === equation?.b)
  const vectorSum =
    (equation?.op === 'add' || equation?.op === 'subtract') &&
    a &&
    b &&
    !a.scalar &&
    !b.scalar &&
    a.coords.length === b.coords.length
  const construction =
    vectorSum && (step?.visual?.kind === 'translate' || step?.visual?.kind === 'parallelogram')
  const guides: Plot[] = []
  step?.arrows?.forEach((arrow, i) =>
    guides.push({
      name: arrow.label,
      coords: arrow.end.map((value) => value.toNumber()),
      start: arrow.start?.map((value) => value.toNumber()),
      color: objectColors[i % objectColors.length],
      duration: animation.move,
    }),
  )
  if (vectorSum && a && b && step?.visual) {
    guides.push(...vectorComponentPlots(step.visual, a, b, equation.op === 'subtract'))
  }
  if (
    a?.scalar &&
    b?.scalar &&
    (equation?.op === 'add' || equation?.op === 'subtract') &&
    step?.stage !== 'inputs'
  ) {
    const direction = equation.op === 'subtract' ? -b.coords[0] : b.coords[0]
    guides.push({
      name: '$number-line',
      role: 'guide',
      color: b.color,
      start: a.coords,
      coords: [a.coords[0] + direction],
      enterFrom: a.coords,
      duration: animation.move,
    })
  }
  if (construction && a && b) {
    const direction = b.coords.map((value) => (equation.op === 'subtract' ? -value : value))
    const end = a.coords.map((value, i) => value + direction[i])
    guides.push({
      name: '$translate',
      role: 'guide',
      color: b.color,
      coords: end,
      start: a.coords,
      enterFrom: direction,
      duration: animation.move,
    })
    if (step?.visual?.kind === 'parallelogram' && method === 'parallelogram') {
      guides.push({
        name: '$parallelogram',
        role: 'guide',
        color: a.color,
        coords: end,
        start: direction,
        enterFrom: a.coords,
        duration: animation.move,
      })
    }
  }

  const showReferences = Boolean(
    instructional && equation && step && (step.stage !== 'inputs' || guides.length),
  )
  if (showReferences) {
    plots.forEach((plot) => {
      plot.reference = true
    })
    if (transform && showResult) {
      basis.forEach((column, i) =>
        guides.push({
          name: 'Original e' + '₁₂₃'[i],
          reference: true,
          coords: column.map((_, axis) => Number(axis === i)),
          color: objectColors[(i + 2) % objectColors.length],
        }),
      )
      // The mapped basis is foreground while the original basis and vector remain in place.
      plots
        .filter((plot) => plot.name.startsWith(matrixName + ' e'))
        .forEach((plot) => {
          plot.reference = false
        })
    }
    if (equation?.op === 'project' && b) {
      const magnitude = Math.hypot(...b.coords)
      if (magnitude > 0)
        guides.push({
          name: '$projection-direction',
          fit: false,
          reference: true,
          role: 'guide',
          color: b.color,
          start: b.coords.map((value) => (-value / magnitude) * 40),
          coords: b.coords.map((value) => (value / magnitude) * 40),
          enterFrom: b.coords.map((value) => (value / magnitude) * 40),
        })
    }
  }
  const result = values.get(equation?.name ?? '')
  if (equation && result && showResult) {
    const output = toPlot(equation.name, result, resultColor)
    const original =
      equation.op === 'scale' || equation.op === 'multiply'
        ? b?.scalar && !a?.scalar
          ? a
          : b
        : equation.op === 'project' || equation.op === 'normalize' || equation.op === 'divide'
          ? a
          : undefined
    for (const plot of output) {
      if (original && original.coords.length === plot.coords.length) {
        plot.enterFrom = original.coords
        plot.duration = equation.op === 'multiply' ? animation.transform : animation.move
        plot.rotation = transform ? rotation : undefined
      }
      if (equation.op === 'project' && a)
        guides.push({
          name: '$projection',
          role: 'guide',
          coords: plot.coords,
          start: a.coords,
          enterFrom: a.coords,
          color: resultColor,
          duration: animation.move,
        })
      plots.push(plot)
    }
  }

  const dimension = Math.max(1, ...[...plots, ...guides].map((plot) => plot.coords.length))
  const grid: Plot[] =
    transform || area
      ? basis.map((coords, i) => {
          const identity = coords.map((_, j) => Number(i === j))
          return {
            name: '$grid' + i,
            role: 'grid',
            color: resultColor,
            coords: showResult ? coords : identity,
            enterFrom: identity,
            duration: animation.transform,
            rotation,
          }
        })
      : []

  return {
    plots,
    motion: [...plots, ...guides, ...grid],
    fit: [
      ...plots,
      ...guides,
      ...(area
        ? [
            { name: '$unit-square-corner', coords: [1, 1], color: resultColor },
            {
              name: '$transformed-square-corner',
              coords: basis[0].map((value, i) => value + basis[1][i]),
              color: resultColor,
            },
          ]
        : []),
    ],
    grid: transform && (!showReferences || showResult),
    showReferences,
    area,
    areaReference: determinantArea && instructional,
    dimension,
    vectorSum: Boolean(vectorSum),
  }
}
