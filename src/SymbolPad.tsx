import { useId, useState } from 'react'
import { symbolGroups } from './config/symbols.ts'

export function SymbolPad({ target }: { target: HTMLInputElement | null }) {
  const [open, setOpen] = useState(false)
  const [category, setCategory] = useState<keyof typeof symbolGroups>('Arithmetic')
  const panelId = useId()
  const ready = Boolean(target?.isConnected && !target.disabled && !target.readOnly)

  function insert(prefix: string, suffix?: string) {
    if (!target || !ready) return
    const { value, selectionStart, selectionEnd } = target
    const start = selectionStart ?? value.length
    const end = selectionEnd ?? start
    const selection = value.slice(start, end)
    const insertion = suffix ? prefix + selection + suffix : prefix
    const next = value.slice(0, start) + insertion + value.slice(end)
    // Use the native setter so React detects the change through its normal input event.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(target, next)
    target.dispatchEvent(new Event('input', { bubbles: true }))
    target.focus()
    const cursor = start + (suffix && !selection ? prefix.length : insertion.length)
    target.setSelectionRange(cursor, cursor)
  }

  return (
    <div className="symbol-pad">
      <button
        type="button"
        className="symbol-pad-toggle"
        aria-label="Symbols"
        aria-expanded={open}
        aria-controls={panelId}
        title="Symbols"
        onClick={() => setOpen(!open)}
      >
        ▦
      </button>
      {open && (
        <section className="panel symbol-pad-panel" id={panelId} aria-label="Symbol keypad">
          <div className="panel-header">
            <h2>Symbols</h2>
          </div>
          <div className="symbol-pad-body">
            <div className="toolbox-tabs" role="group" aria-label="Symbol categories">
              {(Object.keys(symbolGroups) as (typeof category)[]).map((item) => (
                <button
                  type="button"
                  key={item}
                  aria-pressed={item === category}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            {!ready && <p>Select a math field to insert a symbol.</p>}
            {category === 'Notation' && (
              <p>These symbols are for notation. Calculation support varies by symbol.</p>
            )}
            <div className="symbol-pad-grid">
              {(symbolGroups[category] as [string, string, string?, string?][]).map(
                ([label, name, prefix, suffix]) => (
                  <button
                    type="button"
                    key={name}
                    title={name}
                    aria-label={name}
                    disabled={!ready}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => insert(prefix ?? label, suffix)}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
