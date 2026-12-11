import { useMemo, useRef, useState } from 'react'
import type { ModuleContent, ModuleTarget } from './moduleContent.ts'
import { checkModuleBatch } from './moduleLibrary.ts'
import { inspectModuleFile } from './moduleValidation.ts'
import type { ModuleInspection } from './moduleValidation.ts'
import exampleSource from '../example-module.json?raw'

export function ModuleImporter({
  installed,
  target,
  customIds,
  install,
}: {
  installed: ModuleContent[]
  target?: ModuleTarget
  customIds: string[]
  install: (modules: ModuleContent[]) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const revision = useRef(0)
  const [incoming, setIncoming] = useState<ModuleInspection[]>([])
  const [notice, setNotice] = useState('')
  const [dragging, setDragging] = useState(false)
  const [reading, setReading] = useState(false)
  const preview = useMemo(() => {
    const reports = incoming.map((item) => ({
      ...item,
      errors: [...item.errors],
      warnings: [...item.warnings],
    }))
    return { reports, next: checkModuleBatch(reports, installed, customIds, target) }
  }, [incoming, installed, customIds, target])

  async function read(files: File[]) {
    if (!files.length) return
    const request = ++revision.current
    setNotice('')
    setIncoming([])
    if (files.length > 25 || files.reduce((sum, file) => sum + file.size, 0) > 5_000_000) {
      setReading(false)
      setNotice('Choose at most 25 files totaling up to 5 MB.')
      return
    }
    setReading(true)
    const results = await Promise.all(
      files.map(async (file): Promise<ModuleInspection[]> => {
        if (file.size > 1_000_000)
          return [
            {
              title: file.name,
              errors: ['This file exceeds 1 MB. Split the module into smaller parts.'],
              warnings: [],
              checked: 0,
            },
          ]
        try {
          return inspectModuleFile(await file.text(), target).map((item) => ({
            ...item,
            title: item.title === 'Module file' ? file.name : item.title,
          }))
        } catch {
          return [
            {
              title: file.name,
              errors: ['This file could not be read.'],
              warnings: [],
              checked: 0,
            },
          ]
        }
      }),
    )
    if (request !== revision.current) return
    setIncoming(results.flat())
    setReading(false)
  }

  return (
    <section className="panel module-import" aria-label="Import modules">
      <div
        className={dragging ? 'module-drop active' : 'module-drop'}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault()
            setDragging(true)
          }
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          void read(Array.from(event.dataTransfer.files))
        }}
      >
        <button className="secondary" onClick={() => input.current?.click()}>
          {target ? 'Choose lesson JSON files' : 'Import Module'}
        </button>
        <button
          className="secondary"
          onClick={() => {
            revision.current++
            setReading(false)
            setNotice('')
            setIncoming(inspectModuleFile(exampleSource, target))
          }}
        >
          Preview example module
        </button>
        <span>
          {target
            ? 'Drop a lesson, a set of lessons, or a module file here.'
            : 'Choose or drop JSON files to preview.'}
        </span>
        <input
          ref={input}
          type="file"
          multiple
          accept=".json,application/json"
          aria-label="Module JSON files"
          hidden
          onChange={(event) => {
            void read(Array.from(event.currentTarget.files ?? []))
            event.currentTarget.value = ''
          }}
        />
      </div>
      {reading && <p role="status">Reading module files…</p>}
      {notice && <p role="status">{notice}</p>}
      {preview.reports.length > 0 && (
        <div className="module-preview" aria-label="Module preview">
          {preview.reports.map((report, index) => (
            <article key={index}>
              <h3>{report.title}</h3>
              {report.content && (
                <p>
                  {report.content.sections.length} sections ·{' '}
                  {report.content.sections.filter((item) => item.lesson).length} lessons ·{' '}
                  {report.content.sections.reduce(
                    (total, item) => total + (item.homework?.length ?? 0),
                    0,
                  )}{' '}
                  questions
                </p>
              )}
              <p>
                {report.content ? 'Structure valid' : 'Structure incomplete or invalid'} ·{' '}
                {report.checked} calculation or answer checks passed
              </p>
              {report.errors.length > 0 && (
                <ul className="module-import-errors">
                  {report.errors.map((item, errorIndex) => (
                    <li key={errorIndex}>{item}</li>
                  ))}
                </ul>
              )}
              {report.warnings.length > 0 && (
                <details>
                  <summary>{report.warnings.length} review notes</summary>
                  <ul>
                    {report.warnings.map((item, warningIndex) => (
                      <li key={warningIndex}>{item}</li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          ))}
          <div className="education-progress">
            <button
              className="primary"
              disabled={preview.reports.some((report) => report.errors.length > 0)}
              onClick={() => {
                install(preview.next)
                setNotice('Module import saved.')
                setIncoming([])
              }}
            >
              Confirm import
            </button>
            <button className="secondary" onClick={() => setIncoming([])}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
