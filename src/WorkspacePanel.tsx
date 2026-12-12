import { useId } from 'react'
import { mathDisplay } from './config/math.ts'
import { decimalResult } from './calculationSteps.ts'
import { EquationSteps } from './EquationSteps.tsx'
import type { Step } from './mathObjects.ts'
import type { CSSProperties, ReactNode } from 'react'
import { formulas } from './formulas.ts'
import { operations } from './math.ts'
import { equationOperationChoices } from './workspaceEditing.ts'
import { graphStyle } from './config/graph.ts'
import type { Equation, ExactDisplay, Fraction, Kind, ObjectEntry, Value } from './math.ts'

function dimensionOptions(current: number) {
  const sizes = Array.from({ length: mathDisplay.maxDimension }, (_, i) => i + 1)
  return current > mathDisplay.maxDimension ? [...sizes, current] : sizes
}

export function Matrix({
  children,
  columns,
  className = '',
}: {
  children: ReactNode
  columns: number
  className?: string
}) {
  return (
    <div
      className={'matrix ' + className}
      style={{ gridTemplateColumns: 'repeat(' + columns + ',minmax(0,1fr))' }}
    >
      {children}
    </div>
  )
}

export function ReadValue({
  cells,
  scalar,
  active,
  activeColumns,
  exact,
  reference,
  highlight = 1,
}: {
  cells: Fraction[][]
  scalar?: boolean
  active?: number[]
  activeColumns?: number[]
  exact?: ExactDisplay
  reference?: boolean
  highlight?: number
}) {
  const opacity = reference ? graphStyle.referenceOpacity : graphStyle.activeOpacity
  if (exact?.type === 'expression')
    return (
      <span className="result-scalar" style={{ opacity }}>
        {exact.text}
        {exact.approximation && <small> ≈ {exact.approximation}</small>}
      </span>
    )
  if (exact?.type === 'root')
    return (
      <span className="result-scalar" style={{ opacity }}>
        √({exact.radicand.toString()})
        <small className="result-approximation">
          {' ≈ '}
          {decimalResult({ kind: 'scalar', cells, exact })}
        </small>
      </span>
    )
  const render = (value: Fraction) =>
    value.d === 1n ? (
      value.toString()
    ) : (
      <span className="fraction" aria-label={value.toString()}>
        <span>{String(value.n)}</span>
        <span>{String(value.d)}</span>
      </span>
    )
  if (scalar)
    return (
      <span className="result-scalar" style={{ opacity }}>
        {render(cells[0][0])}
        {exact?.type === 'root-denominator' && ' / √(' + exact.radicand + ')'}
      </span>
    )
  return (
    <>
      {exact?.type === 'root-denominator' && (
        <span className="formula" style={{ opacity }}>
          1/√({exact.radicand.toString()}) ×
        </span>
      )}
      <Matrix columns={cells[0].length} className="read-value">
        {cells.flatMap((row, i) =>
          row.map((value, j) => {
            const marked = active?.includes(i) || activeColumns?.includes(j)
            return (
              <span
                className={marked ? 'highlight' : ''}
                style={
                  {
                    '--highlight-progress': highlight,
                    opacity: marked ? graphStyle.activeOpacity : opacity,
                  } as CSSProperties
                }
                key={i + ',' + j}
              >
                {render(value)}
              </span>
            )
          }),
        )}
      </Matrix>
    </>
  )
}

function GraphVisibilityButton({
  name,
  hidden,
  toggle,
  disabled,
}: {
  name: string
  hidden?: boolean
  toggle: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${hidden ? 'Show' : 'Hide'} ${name} on graph`}
      title={hidden ? 'Show on graph' : 'Hide from graph'}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
        {hidden && <path d="m4 4 16 16" />}
      </svg>
    </button>
  )
}

export function ObjectCard({
  reorder,
  object,
  given,
  cueHighlighted,
  color,
  error,
  activeComponent,
  activeCells,
  reference,
  update,
  remove,
  toggleVisibility,
  duplicate,
}: {
  object: ObjectEntry
  reorder?: ReactNode
  given?: boolean
  cueHighlighted?: boolean
  color: string
  error?: string
  activeComponent?: number
  activeCells?: { row?: number; column?: number }[]
  reference?: boolean
  update: (object: ObjectEntry) => void
  remove: () => void
  toggleVisibility?: () => void
  duplicate?: () => void
}) {
  const rows = object.cells.length
  const columns = object.cells[0].length
  function resize(r: number, c: number) {
    update({
      ...object,
      cells: Array.from({ length: r }, (_, i) =>
        Array.from(
          { length: c },
          (_, j) => object.cells[i]?.[j] ?? (object.preset === 'identity' && i === j ? '1' : '0'),
        ),
      ),
    })
  }
  const fields = object.cells.flatMap((row, i) =>
    row.map((value, j) => {
      const active =
        activeComponent === i ||
        activeCells?.some(
          (cell) =>
            (cell.row === undefined || cell.row === i) &&
            (cell.column === undefined || cell.column === j),
        )
      return (
        <input
          key={i + ',' + j}
          data-math-input
          aria-label={object.name + ' row ' + (i + 1) + ' column ' + (j + 1)}
          spellCheck={false}
          value={value}
          className={active ? 'active-component' : undefined}
          style={reference && !active ? { opacity: graphStyle.referenceOpacity } : undefined}
          onChange={(event) =>
            update({
              ...object,
              cells: object.cells.map((line, r) =>
                line.map((cell, c) => (r === i && c === j ? event.target.value : cell)),
              ),
            })
          }
        />
      )
    }),
  )
  return (
    <div
      className={'object-card' + (cueHighlighted ? ' cue-highlight' : '')}
      style={{ borderLeftColor: color }}
    >
      <div className="object-top">
        {reorder}
        {given && <span className="kind given-object">Given</span>}
        <span className="kind">{object.preset === 'variable' ? 'Variable' : object.kind}</span>
        <div className="object-actions">
          {duplicate && (
            <button
              type="button"
              aria-label={'Duplicate ' + object.name}
              title="Duplicate object"
              onClick={duplicate}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
              </svg>
            </button>
          )}
          {toggleVisibility && (
            <GraphVisibilityButton
              name={object.name}
              hidden={object.hidden}
              toggle={toggleVisibility}
            />
          )}
          <button type="button" aria-label={'Remove ' + object.name} onClick={remove}>
            ×
          </button>
        </div>
      </div>
      <div className="object-expression">
        <input
          className="math-name"
          style={{ color }}
          aria-label="Object name"
          value={object.name}
          spellCheck={false}
          onChange={(event) => update({ ...object, name: event.target.value })}
        />
        <span className="equals">=</span>
        {object.kind === 'scalar' ? (
          <div className="scalar-field">{fields}</div>
        ) : (
          <Matrix columns={columns}>{fields}</Matrix>
        )}
      </div>
      {object.kind !== 'scalar' && (
        <div className="dimensions">
          <label>
            {object.kind === 'vector' ? 'Dimensions' : 'Rows'}{' '}
            <select value={rows} onChange={(event) => resize(Number(event.target.value), columns)}>
              {dimensionOptions(rows).map((size) => (
                <option key={size}>{size}</option>
              ))}
            </select>
          </label>
          {object.kind === 'matrix' && (
            <label>
              Columns{' '}
              <select
                value={columns}
                onChange={(event) => resize(rows, Number(event.target.value))}
              >
                {dimensionOptions(columns).map((size) => (
                  <option key={size}>{size}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="status">
          {error}
        </p>
      )}
    </div>
  )
}

export function EquationCard({
  reorder,
  objectNames,
  equation,
  explain,
  values,
  selected,
  steps,
  activeStep,
  chooseStep,
  readOnly,
  error,
  select,
  update,
  remove,
}: {
  explain?: (id: string) => void
  equation: Equation
  values: Map<string, Value>
  objectNames: string[]
  reorder?: ReactNode
  selected: boolean
  steps: Step[]
  activeStep?: number
  chooseStep?: (index: number) => void
  readOnly?: boolean
  error?: string
  select: (keepCurrentStep?: boolean) => void
  update: (equation: Equation) => void
  remove: () => void
}) {
  const operation = operations.find((item) => item.id === equation.op)!
  const choices = equationOperationChoices(equation, values, objectNames)
  const formula = formulas.find((item) => item.id === equation.formulaId)
  const help = explain && (
    <button
      type="button"
      className="formula-help"
      aria-label={'Explain ' + operation.label}
      onClick={() => explain('operation:' + operation.id)}
    >
      ?
    </button>
  )
  const inputs = formula?.inputs ?? operation.inputs
  const functions: Partial<Record<Equation['op'], string>> = {
    determinant: 'det',
    ref: 'ref',
    rref: 'rref',
    eigenvalues: 'spec',
    eigenvectors: 'eigvec',
    diagonalize: 'diag',
    normalize: 'unit',
    distance: 'd',
    angle: '∠',
    characteristic: 'p',
    rankNullity: 'rank/nullity',
    changeBasis: 'coordinates',
    gramSchmidt: 'GS',
    leastSquares: 'fit',
    weightedDot: 'weighted inner product',
  }
  const functionName = functions[operation.id]
  const listId = useId()
  const result = values.get(equation.name)
  const isEquality = equation.op === 'expression' && equation.a.includes('=')
  const approximation = result && result.exact?.type !== 'root' && decimalResult(result)
  function operand(key: 'a' | 'b' | 'c', kinds: Kind[]) {
    const options = [...values].filter(
      ([name, value]) => name !== equation.name && kinds.includes(value.kind),
    )
    const expression = operation.id === 'expression'
    const prompt = expression
      ? '2*x_1 + sqrt(3) = 7'
      : kinds.includes('scalar')
        ? 'Value or name'
        : kinds.join(' or ')
    return (
      <>
        <input
          data-math-input
          list={listId + key}
          disabled={readOnly}
          aria-label={
            expression
              ? 'Mathematical expression'
              : key === 'a'
                ? 'First operand'
                : key === 'b'
                  ? 'Second operand'
                  : 'Weight matrix'
          }
          className={'operand' + (expression ? ' operand-expression' : '')}
          value={equation[key] ?? ''}
          placeholder={prompt}
          spellCheck={false}
          onChange={(event) => update({ ...equation, [key]: event.target.value })}
        />
        <datalist id={listId + key}>
          {options.map(([name]) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </>
    )
  }
  return (
    <div className={'equation-card ' + (selected ? 'selected' : '')}>
      <div className="object-top">
        {reorder}
        <button
          className="equation-select"
          hidden={equation.hidden}
          disabled={readOnly}
          onClick={() => select(true)}
          aria-pressed={selected}
          aria-label={'View steps for ' + equation.name}
          title="View calculation steps"
        >
          Steps
        </button>
        <select
          className="equation-operation"
          disabled={readOnly}
          aria-label={'Operation for ' + equation.name}
          value={equation.op}
          onChange={(event) => {
            const choice = choices.find((item) => item.equation.op === event.target.value)
            if (!choice) return
            select()
            update(choice.equation)
          }}
        >
          {choices.map((item) => (
            <option key={item.equation.op} value={item.equation.op}>
              {item.equation.op === equation.op && formula ? formula.title : item.label}
            </option>
          ))}
        </select>
        {!formula && help}
        <div className="object-actions">
          <GraphVisibilityButton
            name={'equation ' + equation.name}
            hidden={equation.hidden}
            disabled={readOnly}
            toggle={() => update({ ...equation, hidden: !equation.hidden })}
          />
          <button
            disabled={readOnly}
            aria-label={'Remove equation ' + equation.name}
            onClick={remove}
          >
            ×
          </button>
        </div>
      </div>
      {formula && (
        <div className="formula-guide">
          <span className="formula">
            {formula.notation}{' '}
            {explain && (
              <button
                type="button"
                className="formula-help"
                aria-label={'Explain ' + formula.title}
                onClick={() => explain(formula.id)}
              >
                ?
              </button>
            )}
          </span>
          <small>{formula.description}</small>
        </div>
      )}
      <div className="object-expression equation-expression">
        <input
          className="math-name"
          aria-label="Result name"
          disabled={readOnly}
          value={equation.name}
          onChange={(event) => update({ ...equation, name: event.target.value })}
        />
        {!isEquality && <span className="equals">=</span>}
        {functionName && <span>{functionName}(</span>}
        {operation.id === 'project' && <span>proj</span>}
        {operation.id === 'magnitude' && <span>‖</span>}
        {operation.id === 'squareRoot' && <span>√(</span>}
        {operand('a', inputs[0])}
        {inputs.length >= 2 && (
          <>
            <span>
              {functionName ? ',' : operation.id === 'project' ? 'onto' : operation.symbol}
            </span>
            {operand('b', inputs[1])}
          </>
        )}
        {inputs[2] && (
          <>
            <span>,</span>
            {operand('c', inputs[2])}
          </>
        )}
        {functionName || operation.id === 'squareRoot' ? (
          <span>)</span>
        ) : operation.id === 'magnitude' ? (
          <span>‖</span>
        ) : (
          operation.id === 'transpose' && <span>ᵀ</span>
        )}
      </div>
      <div hidden={equation.hidden}>
        {error ? (
          <p className="error" role="status">
            {error}
          </p>
        ) : (
          result && (
            <div className="equation-result">
              <span>{isEquality ? 'Difference' : '='}</span>
              <ReadValue
                cells={result.cells}
                exact={result.exact}
                scalar={result.kind === 'scalar'}
              />
              {approximation && <small className="result-approximation">≈ {approximation}</small>}
            </div>
          )
        )}
        {steps.length > 0 && chooseStep && (
          <EquationSteps
            steps={steps}
            active={activeStep}
            choose={chooseStep}
            onOpen={readOnly || equation.hidden ? undefined : () => select(true)}
            renderCells={(step) =>
              step.cells && (
                <ReadValue
                  cells={step.cells}
                  exact={step.exact}
                  active={step.active}
                  scalar={step.stage === 'result' && result?.kind === 'scalar'}
                />
              )
            }
          />
        )}
      </div>
    </div>
  )
}
