import { Fragment } from 'react'
import { equationNotation } from './calculationSteps.ts'
import type { Equation, Value } from './mathObjects.ts'
import { ReadValue } from './WorkspacePanel.tsx'

export function SubstitutedEquation({
  equation,
  operands,
}: {
  equation: Equation
  operands: Value[]
}) {
  const markers = operands.map((_, index) => '\u0000' + index + '\u0000')
  const parts = equationNotation(equation, markers).split(/\u0000(\d+)\u0000/)

  return (
    <div className="formula matrix-in-formula substituted-equation">
      {parts.map((part, index) => {
        if (index % 2 === 0) {
          const text =
            index > 0 && operands[Number(parts[index - 1])].kind === 'vector'
              ? part.replace(/^ᵀ/, '')
              : part
          return text.trim() && <span key={index}>{text}</span>
        }
        const value = operands[Number(part)]
        const transposed = value.kind === 'vector' && parts[index + 1]?.startsWith('ᵀ')
        if (transposed) {
          return (
            <div key={index} className="transposed-operand" aria-label="Transposed vector">
              <ReadValue {...value} cells={[value.cells.map(([entry]) => entry)]} />
              <sup aria-hidden="true">T</sup>
            </div>
          )
        }
        return (
          <Fragment key={index}>
            <ReadValue {...value} scalar={value.kind === 'scalar'} />
          </Fragment>
        )
      })}
    </div>
  )
}
