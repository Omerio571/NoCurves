import { ObjectCard } from '../WorkspacePanel.tsx'
import { operationDefinitionsById, nextAvailableName } from './workspaceInputs.ts'
import { graphStyle } from '../config/graph.ts'
import { objectPresets } from '../objectPresets.ts'
import { operations } from '../operationDefinitions.ts'
import type { Equation } from '../mathObjects.ts'
import type { Question } from './model.ts'

export function GivensEditor({
  question,
  update,
}: {
  question: Question
  update: (next: Question) => void
}) {
  function replaceName(previous: string, next: string) {
    return question.steps.map((cue) => ({
      ...cue,
      highlight: cue.highlight?.flatMap((name) =>
        name === previous ? (next ? [next] : []) : [name],
      ),
      equation: cue.equation === previous ? next || undefined : cue.equation,
    }))
  }
  function updateEquation(index: number, next: Equation) {
    const previous = question.equations[index].name
    update({
      ...question,
      equations: question.equations.map((item, i) =>
        i === index
          ? next
          : previous === next.name
            ? item
            : {
                ...item,
                a: item.a === previous ? next.name : item.a,
                b: item.b === previous ? next.name : item.b,
              },
      ),
      steps: previous === next.name ? question.steps : replaceName(previous, next.name),
    })
  }
  return (
    <details open className="homework-editor-section">
      <summary>Givens and equations</summary>
      <p>
        Enter initial values in cells. Use math symbols or names of given scalars within
        expressions.
      </p>
      <div className="homework-actions">
        {(['scalar', 'vector', 'matrix'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className="secondary"
            onClick={() => {
              const preset = objectPresets[kind]
              update({
                ...question,
                givens: [
                  ...question.givens,
                  {
                    id: crypto.randomUUID(),
                    name: nextAvailableName(preset.names, question),
                    kind,
                    cells: preset.cells,
                  },
                ],
              })
            }}
          >
            + {objectPresets[kind].label}
          </button>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() =>
            update({
              ...question,
              equations: [
                ...question.equations,
                {
                  op: 'add',
                  name: nextAvailableName(['r'], question),
                  a: '',
                  b: '',
                },
              ],
            })
          }
        >
          + Equation
        </button>
      </div>
      <div className="homework-objects">
        {question.givens.map((given, i) => (
          <ObjectCard
            key={given.id}
            object={given}
            color={graphStyle.objectColors[i % graphStyle.objectColors.length]}
            remove={() =>
              update({
                ...question,
                givens: question.givens.filter((item) => item.id !== given.id),
                steps: replaceName(given.name, ''),
              })
            }
            update={(next) =>
              update({
                ...question,
                givens: question.givens.map((item) => (item.id === next.id ? next : item)),
                equations: question.equations.map((item) => ({
                  ...item,
                  a: item.a === given.name ? next.name : item.a,
                  b: item.b === given.name ? next.name : item.b,
                })),
                steps: replaceName(given.name, next.name),
              })
            }
          />
        ))}
      </div>
      {question.equations.map((equation, i) => (
        <div className="homework-equation-fields" key={i}>
          <label>
            Result name{' '}
            <input
              value={equation.name}
              onChange={(event) => updateEquation(i, { ...equation, name: event.target.value })}
            />
          </label>
          <label>
            Operation{' '}
            <select
              value={equation.op}
              onChange={(event) => {
                const op = operations.find((item) => item.id === event.target.value)!
                updateEquation(i, {
                  ...equation,
                  op: op.id,
                  formulaId: undefined,
                  b: op.inputs.length >= 2 ? equation.b : '',
                  c: op.inputs.length === 3 ? equation.c : undefined,
                })
              }}
            >
              {operations.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            First operand{' '}
            <input
              list={'given-names-' + i}
              value={equation.a}
              onChange={(event) => updateEquation(i, { ...equation, a: event.target.value })}
            />
          </label>
          {operationDefinitionsById.get(equation.op)!.inputs.length >= 2 && (
            <label>
              Second operand{' '}
              <input
                list={'given-names-' + i}
                value={equation.b}
                onChange={(event) => updateEquation(i, { ...equation, b: event.target.value })}
              />
            </label>
          )}
          {equation.op === 'weightedDot' && (
            <label>
              Weight matrix{' '}
              <input
                list={'given-names-' + i}
                value={equation.c ?? ''}
                onChange={(event) => updateEquation(i, { ...equation, c: event.target.value })}
              />
            </label>
          )}
          <datalist id={'given-names-' + i}>
            {[...question.givens, ...question.equations.slice(0, i)].map((item, j) => (
              <option key={j} value={item.name} />
            ))}
          </datalist>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              update({
                ...question,
                equations: question.equations.filter((_, j) => i !== j),
                steps: replaceName(equation.name, ''),
              })
            }
          >
            Remove equation
          </button>
        </div>
      ))}
    </details>
  )
}
