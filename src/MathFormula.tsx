import { formulaLines } from './formulaLines.ts'

export function MathFormula({ text }: { text: string }) {
  if (!text) return null
  return (
    <span className="formula math-formula">
      {formulaLines(text).map((line, i) => (
        <span
          key={i}
          className={i > 0 && line.startsWith('=') ? 'formula-continuation' : undefined}
        >
          {line.split(/ (?=[+−×÷·] )/).map((term, termIndex) => (
            <span className="formula-term" key={termIndex}>
              {termIndex > 0 && ' '}
              {term}
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}
