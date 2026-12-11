import type { ReactNode } from 'react'
import type { Step } from './mathObjects.ts'

function groupedSteps(steps: Step[]) {
  const groups: { title?: string; entries: { step: Step; index: number }[] }[] = []
  steps.forEach((step, index) => {
    const title =
      step.phase ?? (steps.length > 7 && !step.stage ? 'Intermediate operations' : undefined)
    const previous = groups.at(-1)
    if (previous?.title === title && previous) previous.entries.push({ step, index })
    else groups.push({ title, entries: [{ step, index }] })
  })
  return groups
}

export function EquationSteps({
  steps,
  active,
  choose,
  renderCells,
}: {
  steps: Step[]
  active?: number
  choose: (index: number) => void
  renderCells: (step: Step) => ReactNode
}) {
  return (
    <details className="equation-steps">
      <summary>Show steps</summary>
      {groupedSteps(steps).map(({ title, entries }) => {
        const list = (
          <ol className="equation-step-list" start={entries[0].index + 1}>
            {entries.map(({ step, index }) => (
              <li key={index}>
                <button
                  type="button"
                  aria-current={active === index ? 'step' : undefined}
                  onClick={() => choose(index)}
                >
                  <span>{step.text}</span>
                  {step.formula && <span className="formula">{step.formula}</span>}
                  {renderCells(step)}
                </button>
              </li>
            ))}
          </ol>
        )
        return title ? (
          <details
            key={entries[0].index}
            open={entries.some((entry) => entry.index === active) || undefined}
          >
            <summary>{title}</summary>
            {list}
          </details>
        ) : (
          <div key={entries[0].index}>{list}</div>
        )
      })}
    </details>
  )
}
