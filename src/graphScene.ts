import { animation } from './config/animation.ts'
import { graphStyle } from './config/graph.ts'
import type { Plot } from './graphMotion.ts'
import type { Equation, ObjectEntry, Step, Value } from './mathObjects.ts'
import { rotationForBasis } from './rotationMotion.ts'
import { scalarApproximation } from './scalarExpressions.ts'
import type { ConstructionMethod } from './vectorConstruction.ts'
import { vectorComponentPlots } from './componentScene.ts'
import { matrixColumns, matrixOutline, matrixPlots } from './matrixScene.ts'
import { angleOutline } from './angleScene.ts'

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
  selectedEquation: Equation | undefined,
  selectedStep: Step | undefined,
  method: ConstructionMethod,
  instructional = false,
  hiddenEquations?: ReadonlySet<string>,
) {
  const hidden =
    selectedEquation && (selectedEquation.hidden || hiddenEquations?.has(selectedEquation.name))
  const equation = hidden ? undefined : selectedEquation
  const step = hidden ? undefined : selectedStep
  const { objectColors, resultColor } = graphStyle
  const plottedMatrices = new Set<string>()
  const hiddenPlots = new Set<Plot>()
  const operands = equation ? [equation.a, equation.b, equation.c] : []
  const plots = objects.flatMap((object, i) => {
    const value = values.get(object.name)
    const color = objectColors[i % objectColors.length]
    const isMatrix = value?.kind === 'matrix' && (!equation || operands.includes(object.name))
    if (isMatrix) plottedMatrices.add(object.name)
    const original = isMatrix
      ? matrixPlots(object.name, matrixColumns(value), color)
      : value
        ? toPlot(object.name, value, color, object.id)
        : []
    if (object.hidden) original.forEach((plot) => hiddenPlots.add(plot))
    return original
  })
  const showResult = step?.stage === 'result'
  const matrixName =
    equation?.a ?? objects.find((item) => item.kind === 'matrix' && values.has(item.name))?.name
  const matrix =
    values.get(matrixName ?? '') ??
    (equation?.op === 'expression' ? undefined : step?.operands?.[0])
  const basis = matrixColumns(matrix)
  const validBasis = basis.length > 0 && basis.flat().every(Number.isFinite)
  const squareBasis = validBasis && basis.length > 1 && basis.length === basis[0].length
  const right = values.get(equation?.b ?? '') ?? step?.operands?.[1]
  const transform = equation?.op === 'multiply' && squareBasis && right?.kind === 'vector'
  const determinantArea = equation?.op === 'determinant' && squareBasis && basis.length === 2
  const determinantVolume = equation?.op === 'determinant' && squareBasis && basis.length === 3
  const area = determinantArea && showResult
  const rotation = validBasis ? rotationForBasis(basis, showResult) : undefined
  if (equation) {
    for (const [index, name] of operands.entries()) {
      if (!name) continue
      const before = plots.length
      const value =
        values.get(name) ?? (equation.op === 'expression' ? undefined : step?.operands?.[index])
      if (value?.kind === 'matrix' && !plottedMatrices.has(name)) {
        plots.push(...matrixPlots(name, matrixColumns(value), objectColors[3]))
        plottedMatrices.add(name)
      } else if (value && !plots.some((item) => item.name === name)) {
        plots.push(...toPlot(name, value, objectColors[3]))
      }
      if (hiddenEquations?.has(name)) {
        plots.slice(before).forEach((plot) => hiddenPlots.add(plot))
      }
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
  if (determinantVolume) {
    const unit = basis.map((column, index) => column.map((_, axis) => Number(axis === index)))
    if (instructional || showResult)
      guides.push(
        ...matrixOutline('$unit-volume', unit, objectColors[0]).map((plot) => ({
          ...plot,
          reference: true,
        })),
      )
    if (showResult) guides.push(...matrixOutline('$mapped-volume', basis, resultColor))
  }
  step?.arrows?.forEach((arrow, i) =>
    guides.push({
      name: arrow.label,
      coords: arrow.end.map((value) => value.toNumber()),
      start: arrow.start?.map((value) => value.toNumber()),
      scalar: arrow.scalar,
      color: objectColors[i % objectColors.length],
      duration: animation.move,
      delay: step.staggerArrows ? i * animation.componentInterval : undefined,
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

  if (
    step?.cells?.length &&
    step.stage !== 'result' &&
    equation &&
    ['ref', 'rref', 'rankNullity', 'power', 'inverse'].includes(equation.op) &&
    matrix?.kind === 'matrix'
  ) {
    const width = matrix.cells[0].length
    const cells =
      equation.op === 'inverse' ? step.cells.map((row) => row.slice(0, width)) : step.cells
    guides.push(
      ...matrixPlots(
        'Current matrix',
        matrixColumns({
          kind: 'matrix',
          cells,
        }),
        resultColor,
      ),
    )
    if (equation.op === 'inverse' && step.cells[0].length === 2 * width)
      guides.push(
        ...matrixPlots(
          'Right block',
          matrixColumns({ kind: 'matrix', cells: step.cells.map((row) => row.slice(width)) }),
          objectColors[3],
        ),
      )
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
    if (equation.op === 'angle' && a && b)
      guides.push(...angleOutline(a.coords, b.coords, resultColor))
    if (equation.op === 'distance' && a && b)
      guides.push({
        name: '$distance',
        role: 'outline',
        start: b.coords,
        coords: a.coords,
        color: resultColor,
      })
    const labels =
      equation.op === 'rankNullity'
        ? ['rank', 'nullity']
        : equation.op === 'characteristic'
          ? ['λ² coefficient', 'λ coefficient', 'constant']
          : equation.op === 'eigenvalues'
            ? ['λ₁', 'λ₂']
            : undefined
    const output = labels
      ? matrixColumns(result).flatMap((coords, i): Plot[] =>
          coords.every(Number.isFinite)
            ? [{ name: labels[i], coords, color: resultColor, scalar: true }]
            : [],
        )
      : result.kind === 'matrix'
        ? matrixPlots(equation.name, matrixColumns(result), resultColor)
        : toPlot(equation.name, result, resultColor)
    const original =
      equation.op === 'scale' || equation.op === 'multiply'
        ? b?.scalar && !a?.scalar
          ? a
          : b
        : equation.op === 'project' || equation.op === 'normalize' || equation.op === 'divide'
          ? a
          : undefined
    for (const plot of output) {
      if (!plot.role && original && original.coords.length === plot.coords.length) {
        plot.enterFrom = original.coords
        plot.duration = equation.op === 'multiply' ? animation.transform : animation.move
        plot.rotation = transform ? rotation : undefined
      }
      if (equation.op === 'project' && a) {
        guides.push({
          name: '$projection',
          role: 'guide',
          coords: plot.coords,
          start: a.coords,
          enterFrom: a.coords,
          color: resultColor,
          duration: animation.move,
        })
        guides.push({
          name: 'Perpendicular residual',
          role: 'guide',
          start: plot.coords,
          coords: a.coords,
          color: objectColors[3],
        })
      }
      plots.push(plot)
    }
  }

  // Keep hidden inputs available while constructing the current calculation.
  const plottable = (plot: Plot) => plot.coords.length <= 3 && (plot.start?.length ?? 0) <= 3
  const visiblePlots = plots.filter((plot) => !hiddenPlots.has(plot) && plottable(plot))
  const visibleGuides = guides.filter(plottable)
  const dimension = Math.max(
    1,
    ...[...visiblePlots, ...visibleGuides].map((plot) => plot.coords.length),
  )
  const grid: Plot[] =
    (transform || area) && basis.length <= 3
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
    plots: visiblePlots,
    motion: [...visiblePlots, ...visibleGuides, ...grid],
    fit: [
      ...visiblePlots,
      ...visibleGuides,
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
    grid: transform && basis.length <= 3 && (!showReferences || showResult),
    showReferences,
    area,
    areaReference: determinantArea && instructional,
    dimension,
    vectorSum: Boolean(vectorSum),
  }
}
