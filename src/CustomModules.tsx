import { useState } from 'react'
import { ModuleBuilder } from './ModuleBuilder.tsx'
import { ModuleImporter } from './ModuleImporter.tsx'
import type { ModuleContent, ModuleTarget } from './moduleContent.ts'
import prompt from '../MODULE_CREATION_PROMPT.md?raw'
import schema from '../module.schema.json?raw'
import guide from '../MODULE_FORMAT.md?raw'
import example from '../example-module.json?raw'

function downloadAuthoringKit() {
  const text = [
    prompt.trim(),
    '## Reference format\n\n' + guide.trim(),
    '## JSON schema\n\n' + '~~~json\n' + schema.trim() + '\n~~~',
    '## Working example\n\n' + '~~~json\n' + example.trim() + '\n~~~',
  ].join('\n\n')
  const url = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'no-curves-ai-module-kit.md'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function CustomModules({
  installed,
  editing,
  target,
  customIds,
  install,
  back,
  openQuestions,
}: {
  installed: ModuleContent[]
  editing?: ModuleContent
  target?: ModuleTarget
  customIds: string[]
  install: (modules: ModuleContent[]) => void
  back: () => void
  openQuestions: () => void
}) {
  const [action, setAction] = useState<'build' | 'import'>(editing && !target ? 'build' : 'import')
  return (
    <main className="education-page">
      <button className="secondary" onClick={back}>
        {target ? 'Back to ' + target.title : 'Back to Modules'}
      </button>
      <h1>
        {target ? 'Add lessons to ' + target.title : 'Custom Modules'}
        <span>.</span>
      </h1>
      <div className="homework-actions" aria-label="Module authoring options">
        <button
          className="secondary"
          aria-pressed={action === 'build'}
          onClick={() => setAction('build')}
        >
          {target ? 'Build lessons' : 'Build a module'}
        </button>
        <button
          className="secondary"
          aria-pressed={action === 'import'}
          onClick={() => setAction('import')}
        >
          Import JSON
        </button>
      </div>
      <section className="panel module-builder" aria-label="AI authoring kit">
        <div className="panel-header">
          <h2>AI authoring kit</h2>
        </div>
        <div className="homework-editor-body">
          <p>
            Give the kit and your lessons, homework, and solutions to your AI. The kit contains the
            instructions, minimum question counts, JSON schema, and a working example.
          </p>
          <div className="homework-actions">
            <button className="primary" onClick={downloadAuthoringKit}>
              Download AI authoring kit
            </button>
          </div>
        </div>
      </section>
      <div className="module-builder" hidden={action !== 'build'}>
        <ModuleBuilder
          initial={target ? undefined : editing}
          target={target}
          installed={installed}
          customIds={customIds}
          save={(modules) => {
            install(modules)
            back()
          }}
        />
      </div>
      <div className="module-builder" hidden={action !== 'import'}>
        <ModuleImporter
          installed={installed}
          customIds={customIds}
          install={(modules) => {
            install(modules)
            if (target) back()
          }}
          target={target}
        />
      </div>
      {!target && (
        <button className="secondary" onClick={openQuestions}>
          Standalone homework questions
        </button>
      )}
    </main>
  )
}
