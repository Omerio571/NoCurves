import { equationNotation, substitutedNotation } from './calculationSteps.ts'
import type { Equation, Step, Value } from './mathObjects.ts'
import { operations } from './operationDefinitions.ts'
import { Matrix, ReadValue } from './WorkspacePanel.tsx'
import { MathFormula } from './MathFormula.tsx'

function entrySymbol(row: number, column: number, columns: number, compact: boolean) {
  return compact ? 'abcdefghi'[row * columns + column] : `a${row + 1},${column + 1}`
}

function GramSchmidtInput({
  name,
  value,
  activeColumns,
  showActual,
}: {
  name: string
  value: Value
  activeColumns: number[]
  showActual: boolean
}) {
  const columns = value.cells[0].length
  const compact = value.cells.length * columns <= 9
  const symbols = value.cells.map((row, i) =>
    row.map((_, j) => entrySymbol(i, j, columns, compact)),
  )
  return (
    <div className="matrix-input-comparison">
      <div className="matrix-input-pair">
        {showActual && (
          <div>
            <h4>Actual {name}</h4>
            <ReadValue {...value} activeColumns={activeColumns} />
          </div>
        )}
        <div>
          <h4>General {name}</h4>
          <Matrix columns={columns} className="read-value">
            {symbols.map((row, i) =>
              row.map((symbol, j) => (
                <span
                  key={`${i}:${j}`}
                  className={activeColumns.includes(j) ? 'highlight' : undefined}
                >
                  {symbol}
                </span>
              )),
            )}
          </Matrix>
        </div>
      </div>
      <p>
        Read down each column to get a vector. The letters show the positions of the numbers in the
        actual matrix.
      </p>
      <div className="formula">
        {symbols[0].map((_, j) => (
          <div key={j}>
            v{j + 1} = ({symbols.map((row) => row[j]).join(', ')})ᵀ
          </div>
        ))}
      </div>
    </div>
  )
}

export function CalculationStepPanel({
  step,
  previousStep,
  equation,
  index,
  length,
  values,
  dependencies,
  fallbackOperands,
}: {
  step: Step
  previousStep?: Step
  equation?: Equation
  index: number
  length: number
  values: Map<string, Value>
  dependencies?: Set<string>
  fallbackOperands?: Value[]
}) {
  const operands = step.operands ?? fallbackOperands ?? []
  const operation = operations.find(({ id }) => id === equation?.op)
  const names = equation
    ? equation.op === 'expression'
      ? [...(dependencies ?? [])]
      : [equation.a, equation.b, equation.c ?? ''].slice(0, operation?.inputs.length)
    : operands.map((_, i) => 'Input ' + (i + 1))
  const inputs = names.flatMap((name, i) => {
    const value = values.get(name) ?? operands[i]
    return value ? [{ name, value }] : []
  })
  const inputValues =
    equation && inputs.length === names.length
      ? substitutedNotation(
          equation,
          inputs.map(({ value }) => value),
        )
      : undefined
  const equationRule = equation && equationNotation(equation)
  const gramSchmidt = equation?.op === 'gramSchmidt'
  const readingColumns =
    gramSchmidt && step.stage === 'inputs' && !step.inputPresentation && step.cells
  const columnRule = readingColumns
    ? equation.a + ' = [' + readingColumns[0].map((_, i) => 'v' + (i + 1)).join('  ') + ']'
    : undefined
  const rule =
    step.rule ?? columnRule ?? (step.stage === 'inputs' ? step.formula : undefined) ?? equationRule
  const substitution =
    step.substitution ??
    (step.inputPresentation !== 'general' && step.formula !== rule ? step.formula : undefined) ??
    (step.stage === 'inputs' ? inputValues : undefined)
  const result = step.stage === 'result' && equation ? values.get(equation.name) : undefined
  const relevantInputs = [...new Map(inputs.map((input) => [input.name, input])).values()]
  const generalOnly = gramSchmidt && step.inputPresentation === 'general'
  const previousMatrix =
    gramSchmidt && previousStep?.inputPresentation === 'substituted' ? inputs[0]?.value : undefined
  const matrixArgument =
    step.stage === 'inputs' &&
    !generalOnly &&
    !readingColumns &&
    inputs.length === 1 &&
    inputs[0].value.kind === 'matrix' &&
    inputValues
      ? inputs[0].value
      : undefined
  const argumentMarker = '\u0000'
  const matrixCall =
    matrixArgument && equation
      ? equationNotation({ ...equation, a: argumentMarker }).split(argumentMarker)
      : undefined
  const previousFormula = previousStep?.working
    ? previousStep.rule
    : (previousStep?.substitution ?? previousStep?.formula ?? previousStep?.rule)
  const showPrevious =
    gramSchmidt && previousStep && (previousMatrix || previousFormula || previousStep.cells)

  return (
    <div className="step-sidebar-content">
      {showPrevious && (
        <section className="step-sidebar-section previous-step" aria-label="Previous step">
          <h3>Previous step</h3>
          {previousMatrix ? (
            <div className="formula matrix-in-formula">
              <span>{equation?.a} =</span>
              <ReadValue {...previousMatrix} />
            </div>
          ) : previousFormula ? (
            <MathFormula text={previousFormula} />
          ) : (
            <p>{previousStep.text}</p>
          )}
        </section>
      )}
      <section className="step-sidebar-section" aria-label="Current step">
        <h3>
          Step {index + 1} of {length}
        </h3>
        <p>{step.text}</p>
        {rule && <MathFormula text={rule} />}
      </section>
      {!generalOnly && (matrixCall || substitution || step.cells || step.working) && (
        <section className="step-sidebar-section" aria-label="Calculation with values">
          <h3>{step.stage === 'result' ? 'Result' : 'With values'}</h3>
          {matrixCall && matrixArgument ? (
            <div className="formula matrix-in-formula">
              <span>{matrixCall[0]}</span>
              <ReadValue {...matrixArgument} />
              <span>{matrixCall[1]}</span>
            </div>
          ) : step.working ? (
            <ol className="calculation-working">
              {step.working.map(({ label, equation }) => (
                <li key={label}>
                  <span>{label}</span>
                  <MathFormula text={equation} />
                </li>
              ))}
            </ol>
          ) : readingColumns ? (
            <div className="matrix-in-formula">
              {readingColumns[0].map((_, column) => (
                <div className="formula matrix-in-formula" key={column}>
                  <span>v{column + 1} =</span>
                  <ReadValue cells={readingColumns.map((row) => [row[column]])} />
                </div>
              ))}
            </div>
          ) : (
            substitution && <MathFormula text={substitution} />
          )}
          {step.cells && !matrixArgument && !readingColumns && (
            <div className={step.working ? 'calculation-working-result' : undefined}>
              {step.working && <span>{step.workingResultLabel ?? 'Result'}</span>}
              <ReadValue
                cells={step.cells}
                active={step.active}
                exact={step.exact}
                scalar={step.scalar || result?.kind === 'scalar'}
              />
            </div>
          )}
        </section>
      )}
      {relevantInputs.length > 0 && (
        <section className="step-sidebar-section step-sidebar-inputs" aria-label="Input objects">
          <h3>Inputs</h3>
          <dl>
            {relevantInputs.map(({ name, value }, index) =>
              gramSchmidt && value.kind === 'matrix' ? (
                <div key={name} className="matrix-input-item">
                  <dt className="sr-only">{name}</dt>
                  <dd>
                    <GramSchmidtInput
                      name={name}
                      value={value}
                      showActual={!generalOnly}
                      activeColumns={(step.operandFocus ?? []).flatMap(({ operand, column }) =>
                        operand === index && column !== undefined ? [column] : [],
                      )}
                    />
                  </dd>
                </div>
              ) : (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    <ReadValue {...value} scalar={value.kind === 'scalar'} />
                  </dd>
                </div>
              ),
            )}
          </dl>
        </section>
      )}
    </div>
  )
}
