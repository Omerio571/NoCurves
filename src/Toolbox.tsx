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
  const [topic, setTopic] = useState('All topics')
  const topicId = useId()
  return (
    <section className="panel toolbox">
      <div className="panel-header">
        <h2>Toolbox</h2>
        <span className="panel-icon" aria-hidden="true">
          ⊞
        </span>
      </div>
      <div className="toolbox-body">
        <div className="toolbox-tabs" aria-label="Toolbox categories">
          {tabs.map((item) => (
            <button
              key={item}
              aria-pressed={tab === item}
              onClick={() => {
                setTab(item)
                setTopic('All topics')
              }}
            >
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
                <span className="tool-arrow" aria-hidden="true">
                  ↗
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <label className="sr-only" htmlFor={topicId}>
              Toolbox topic
            </label>
            <select
              id={topicId}
              className="topic"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
            >
              {['All topics', ...topics].map((group) => (
                <option key={group}>{group}</option>
              ))}
            </select>
            {topics
              .filter((group) => topic === 'All topics' || topic === group)
              .map((group) => (
                <div className="tool-group" key={group}>
                  <h3>{group}</h3>
                  {operations
                    .filter((entry) => entry.group === group)
                    .map((entry) => (
                      <div className="tool-with-help" key={entry.id}>
                        <button className="tool" onClick={() => addEquation(entry.id)}>
                          <span className="tool-symbol" aria-hidden="true">
                            {entry.symbol}
                          </span>
                          <span>{entry.label}</span>
                          <span className="tool-arrow" aria-hidden="true">
                            ↗
                          </span>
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
                </div>
              ))}
          </>
        )}
      </div>
    </section>
  )
}
