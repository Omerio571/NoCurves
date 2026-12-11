import { useId, useState } from 'react'
import { objectPresets } from './objectPresets.ts'
import type { ObjectPreset } from './objectPresets.ts'
import { operations } from './operationDefinitions.ts'
import type { Operation } from './mathObjects.ts'

const tabs = ['Objects', 'Operations'] as const
const topics = [...new Set(operations.map(({ group }) => group))]
const presetKeys = Object.keys(objectPresets) as ObjectPreset[]
const presetSymbols = ['1', 'x', '↗', '▦', 'I', '0⃗', '0']

export function Toolbox({
  addObject,
  addEquation,
  explain,
}: {
  explain: (id: string) => void
  addObject: (kind: ObjectPreset) => void
  addEquation: (operation: Operation) => void
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Operations')
  const groupName = useId()
  return (
    <section className="panel toolbox">
      <div className="panel-header">
        <h2>Toolbox</h2>
      </div>
      <div className="toolbox-body">
        <div className="toolbox-tabs" aria-label="Toolbox categories">
          {tabs.map((item) => (
            <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>
              {item}
            </button>
          ))}
        </div>
        {tab === 'Objects' ? (
          <div className="tool-group">
            {presetKeys.map((id, index) => (
              <button className="tool" key={id} onClick={() => addObject(id)}>
                <span className="tool-symbol" aria-hidden="true">
                  {presetSymbols[index]}
                </span>
                <span>{objectPresets[id].label}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            {topics.map((group) => (
              <details
                className="tool-group"
                name={groupName}
                key={group}
                open={group === 'Arithmetic'}
              >
                <summary>{group}</summary>
                {operations
                  .filter((entry) => entry.group === group)
                  .map((entry) => (
                    <div className="tool-with-help" key={entry.id}>
                      <button className="tool" onClick={() => addEquation(entry.id)}>
                        <span className="tool-symbol" aria-hidden="true">
                          {entry.symbol}
                        </span>
                        <span>{entry.label}</span>
                      </button>
                      <button
                        type="button"
                        className="formula-help"
                        aria-label={'Explain ' + entry.label}
                        onClick={() => explain('operation:' + entry.id)}
                      >
                        ?
                      </button>
                    </div>
                  ))}
              </details>
            ))}
          </>
        )}
      </div>
    </section>
  )
}
