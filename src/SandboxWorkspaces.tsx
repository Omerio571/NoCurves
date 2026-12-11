import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Workspace, WorkspaceCategory } from './storage.ts'
import './education.css'

function WorkspaceRow({
  name,
  count,
  children,
}: {
  name: string
  count: number
  children: ReactNode
}) {
  const titleId = useId()
  const rail = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: true, right: true })

  function updateEdges() {
    const element = rail.current
    if (!element) return
    const left = element.scrollLeft <= 1
    const right = element.scrollLeft + element.clientWidth >= element.scrollWidth - 1
    setEdges((current) =>
      current.left === left && current.right === right ? current : { left, right },
    )
  }

  useEffect(() => {
    const element = rail.current
    if (!element) return
    updateEdges()
    const observer = new ResizeObserver(updateEdges)
    observer.observe(element)
    return () => observer.disconnect()
  }, [count])

  function slide(direction: number) {
    const element = rail.current
    if (element) element.scrollBy({ left: element.clientWidth * direction, behavior: 'auto' })
  }

  return (
    <section className="workspace-row" aria-labelledby={titleId}>
      <div className="workspace-row-heading">
        <h2 id={titleId}>{name}</h2>
        <div className="workspace-row-controls">
          <button
            className="secondary"
            aria-label={'Scroll ' + name + ' left'}
            disabled={edges.left}
            onClick={() => slide(-1)}
          >
            ←
          </button>
          <button
            className="secondary"
            aria-label={'Scroll ' + name + ' right'}
            disabled={edges.right}
            onClick={() => slide(1)}
          >
            →
          </button>
        </div>
      </div>
      <div
        ref={rail}
        className="workspace-rail"
        onScroll={updateEdges}
        role="group"
        aria-label={name + ' workspaces'}
        tabIndex={0}
      >
        {children}
      </div>
    </section>
  )
}

export function SandboxWorkspaces({
  workspaces,
  categories,
  createCategory,
  move,
  open,
  create,
  rename,
  remove,
}: {
  workspaces: Workspace[]
  categories: WorkspaceCategory[]
  createCategory: (name: string) => string | undefined
  move: (workspaceId: string, categoryId?: string) => void
  open: (id: string) => void
  create: (categoryId?: string) => void
  rename: (id: string, title: string) => void
  remove: (id: string) => void
}) {
  const [action, setAction] = useState<{ id: string; type: 'rename' | 'delete' }>()
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [categoryName, setCategoryName] = useState<string>()
  const [categoryError, setCategoryError] = useState('')
  const rows = [...categories, { id: undefined, name: 'Uncategorized' }]
  const workspacesByCategory = new Map<string | undefined, Workspace[]>()
  for (const workspace of workspaces) {
    const group = workspacesByCategory.get(workspace.categoryId)
    if (group) group.push(workspace)
    else workspacesByCategory.set(workspace.categoryId, [workspace])
  }

  return (
    <main className="education-page">
      <h1>
        Sandbox workspaces<span>.</span>
      </h1>
      <span className="sr-only" role="status">
        {message}
      </span>
      <div className="workspace-categories">
        {categoryName === undefined ? (
          <button className="secondary" onClick={() => setCategoryName('')}>
            New category
          </button>
        ) : (
          <form
            className="workspace-categories"
            onSubmit={(event) => {
              event.preventDefault()
              const id = createCategory(categoryName)
              if (!id) {
                setCategoryError('Choose a different category name.')
                return
              }
              setAction(undefined)
              setCategoryName(undefined)
              setCategoryError('')
              setMessage('Category created.')
            }}
          >
            <label>
              Category name
              <input
                value={categoryName}
                autoFocus
                onChange={(event) => {
                  setCategoryName(event.target.value)
                  setCategoryError('')
                }}
                required
              />
            </label>
            <button className="primary" disabled={!categoryName.trim()}>
              Create category
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => {
                setCategoryName(undefined)
                setCategoryError('')
              }}
            >
              Cancel
            </button>
            {categoryError && <p role="alert">{categoryError}</p>}
          </form>
        )}
      </div>
      <div className="workspace-rows">
        {rows.map((category) => {
          const items = workspacesByCategory.get(category.id) ?? []
          return (
            <WorkspaceRow
              key={category.id ?? 'uncategorized'}
              name={category.name}
              count={items.length}
            >
              {items.map((workspace) => {
                const name = workspace.title.trim() || 'Untitled workspace'
                const active = action?.id === workspace.id ? action.type : undefined
                return (
                  <article
                    className="panel workspace-list-card"
                    aria-label={name}
                    key={workspace.id}
                  >
                    <button
                      className="education-card workspace-card workspace-open"
                      onClick={() => open(workspace.id)}
                    >
                      <span className="module-card-icon" aria-hidden="true">
                        ∠
                      </span>
                      <strong>{name}</strong>
                    </button>
                    {active === 'rename' ? (
                      <form
                        className="workspace-card-actions"
                        onSubmit={(event) => {
                          event.preventDefault()
                          const next = title.trim()
                          if (!next) return
                          rename(workspace.id, next)
                          setAction(undefined)
                          setMessage('Workspace renamed to ' + next + '.')
                        }}
                      >
                        <label>
                          Workspace name
                          <input
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                            autoFocus
                            required
                          />
                        </label>
                        <button className="primary" disabled={!title.trim()}>
                          Save name
                        </button>
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => setAction(undefined)}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : active === 'delete' ? (
                      <div
                        className="workspace-card-actions"
                        role="group"
                        aria-label={'Delete ' + name}
                      >
                        <p>Delete this workspace and its contents?</p>
                        <button
                          className="secondary workspace-delete"
                          onClick={() => {
                            remove(workspace.id)
                            setAction(undefined)
                            setMessage(name + ' deleted.')
                          }}
                        >
                          Confirm delete
                        </button>
                        <button className="secondary" onClick={() => setAction(undefined)}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="workspace-card-actions">
                        {categories.length > 0 && (
                          <label>
                            Move to category
                            <select
                              aria-label={'Category for ' + name}
                              value={workspace.categoryId ?? ''}
                              onChange={(event) => {
                                const id = event.target.value
                                move(workspace.id, id || undefined)
                                const destination =
                                  categories.find((item) => item.id === id)?.name ?? 'Uncategorized'
                                setMessage(name + ' moved to ' + destination + '.')
                              }}
                            >
                              <option value="">Uncategorized</option>
                              {categories.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <button
                          className="secondary"
                          aria-label={'Rename ' + name}
                          onClick={() => {
                            setTitle(workspace.title)
                            setAction({ id: workspace.id, type: 'rename' })
                          }}
                        >
                          Rename
                        </button>
                        <button
                          className="secondary workspace-delete"
                          aria-label={'Delete ' + name}
                          onClick={() => setAction({ id: workspace.id, type: 'delete' })}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </article>
                )
              })}
              <button
                className="panel education-card workspace-card workspace-create"
                aria-label={'New workspace in ' + category.name}
                onClick={() => create(category.id)}
              >
                <span className="module-card-icon" aria-hidden="true">
                  +
                </span>
                <strong>New workspace</strong>
              </button>
            </WorkspaceRow>
          )
        })}
      </div>
    </main>
  )
}
