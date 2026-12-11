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
  onOpen,
  renderCells,
}: {
  steps: Step[]
  active?: number
  choose: (index: number) => void
  onOpen?: () => void
  renderCells: (step: Step) => ReactNode
}) {
  return (
    <details
      className="equation-steps"
      onToggle={(event) => {
        if (event.target === event.currentTarget && event.currentTarget.open) onOpen?.()
      }}
    >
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
                  {step.rule && step.rule !== step.formula && (
                    <span className="formula">{step.rule}</span>
                  )}
                  {step.working
                    ? step.working.map(({ label, equation }) => (
                        <span className="formula" key={label}>
                          {label} · {equation}
                        </span>
                      ))
                    : (step.substitution ?? step.formula) && (
                        <span className="formula">{step.substitution ?? step.formula}</span>
                      )}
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
