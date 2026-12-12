import { equationNotation, substitutedNotation } from './calculationSteps.ts'
import type { Equation, Kind, Step, Value } from './mathObjects.ts'
import { operations } from './operationDefinitions.ts'
import { Matrix, ReadValue } from './WorkspacePanel.tsx'
import { MathFormula } from './MathFormula.tsx'
import { SubstitutedEquation } from './SubstitutedEquation.tsx'

const valueGroups: { kind: Kind; title: string; singular: string }[] = [
  { kind: 'scalar', title: 'Scalars', singular: 'Scalar' },
  { kind: 'vector', title: 'Vectors', singular: 'Vector' },
  { kind: 'matrix', title: 'Matrices', singular: 'Matrix' },
]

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
    return value ? [{ name, value, operandIndex: i }] : []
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
  const bracketedSubstitution =
    equation &&
    inputValues &&
    substitution === inputValues &&
    !readingColumns &&
    inputs.some(({ value }) => value.kind !== 'scalar')
  const previousFormula = previousStep?.working
    ? previousStep.rule
    : (previousStep?.substitution ?? previousStep?.formula ?? previousStep?.rule)
  const showPrevious =
    gramSchmidt && previousStep && (previousMatrix || previousFormula || previousStep.cells)
  const resultKind = step.scalar ? 'scalar' : result?.kind
  const resultLabel = valueGroups.find(({ kind }) => kind === resultKind)?.singular
  const showSubstitutedInputs = step.inputPresentation === 'substituted'

  function renderInputs(compareMatrices: boolean) {
    return valueGroups.map(({ kind, title }) => {
      const group = relevantInputs.filter(({ value }) => value.kind === kind)
      if (!group.length) return null
      return (
        <div className="step-value-group" key={kind}>
          <h4>{title}</h4>
          <dl>
            {group.map(({ name, value, operandIndex }) => {
              const compare = compareMatrices && gramSchmidt && value.kind === 'matrix'
              const activeColumns = (step.operandFocus ?? []).flatMap(({ operand, column }) =>
                operand === operandIndex && column !== undefined ? [column] : [],
              )
              return (
                <div key={name} className={compare ? 'matrix-input-item' : undefined}>
                  <dt className={compare ? 'sr-only' : undefined}>{name}</dt>
                  <dd>
                    {compare ? (
                      <GramSchmidtInput
                        name={name}
                        value={value}
                        showActual={!generalOnly}
                        activeColumns={activeColumns}
                      />
                    ) : (
                      <ReadValue
                        {...value}
                        scalar={kind === 'scalar'}
                        activeColumns={activeColumns}
                      />
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
        </div>
      )
    })
  }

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
      {!generalOnly && (substitution || step.cells || step.working) && (
        <section className="step-sidebar-section" aria-label="Calculation with values">
          <h3>{step.stage === 'result' ? 'Result' : 'With values'}</h3>
          {bracketedSubstitution ? (
            <SubstitutedEquation equation={equation} operands={inputs.map(({ value }) => value)} />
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
            <div className="step-value-group">
              <h4>Vectors</h4>
              <div className="matrix-in-formula">
                {readingColumns[0].map((_, column) => (
                  <div className="formula matrix-in-formula" key={column}>
                    <span>v{column + 1} =</span>
                    <ReadValue cells={readingColumns.map((row) => [row[column]])} />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            substitution && <MathFormula text={substitution} />
          )}
          {showSubstitutedInputs && renderInputs(false)}
          {step.cells && !bracketedSubstitution && !readingColumns && (
            <div className={step.working ? 'calculation-working-result' : undefined}>
              {(resultLabel || step.working) && (
                <span className="step-value-type">
                  {step.workingResultLabel ?? resultLabel ?? 'Result'}
                </span>
              )}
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
          {renderInputs(true)}
        </section>
      )}
    </div>
  )
}
