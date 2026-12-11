import { useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'

export function ReorderList<T>({
  items,
  identify,
  label,
  move,
  children,
}: {
  items: T[]
  identify: (item: T, index: number) => string | number
  label: (item: T) => string
  move?: (from: number, to: number) => void
  children: (item: T, handle: ReactNode, index: number) => ReactNode
}) {
  const list = useRef<HTMLDivElement>(null)
  const active = useRef<{ pointer: number; index: number }>(undefined)
  const [target, setTarget] = useState<number>()
  const [announcement, setAnnouncement] = useState('')

  function dropIndex(event: PointerEvent<HTMLButtonElement>) {
    const row = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-reorder-index]')
    return row?.parentElement === list.current ? Number(row.dataset.reorderIndex) : undefined
  }

  function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= items.length) return
    move?.(from, to)
    setAnnouncement(label(items[from]) + ' moved to position ' + (to + 1) + '.')
  }

  function finish(event: PointerEvent<HTMLButtonElement>, canceled = false) {
    const drag = active.current
    if (drag?.pointer !== event.pointerId) return
    active.current = undefined
    setTarget(undefined)
    const destination = canceled ? undefined : dropIndex(event)
    if (destination !== undefined) reorder(drag.index, destination)
  }

  return (
    <>
      <div ref={list}>
        {items.map((item, index) => (
          <div
            key={identify(item, index)}
            data-reorder-index={index}
            className={target === index ? 'reorder-target' : undefined}
          >
            {children(
              item,
              move && items.length > 1 ? (
                <button
                  type="button"
                  className="reorder-handle"
                  draggable={false}
                  aria-label={'Reorder ' + label(item)}
                  title="Drag to reorder or use the Up and Down arrow keys"
                  onPointerDown={(event) => {
                    if (event.button !== 0 || active.current) return
                    active.current = { pointer: event.pointerId, index }
                    event.currentTarget.setPointerCapture(event.pointerId)
                    setTarget(index)
                  }}
                  onPointerMove={(event) => {
                    if (active.current?.pointer === event.pointerId) setTarget(dropIndex(event))
                  }}
                  onPointerUp={(event) => finish(event)}
                  onPointerCancel={(event) => finish(event, true)}
                  onLostPointerCapture={(event) => finish(event, true)}
                  onKeyDown={(event) => {
                    const direction =
                      event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
                    if (!direction) return
                    event.preventDefault()
                    const destination = index + direction
                    reorder(index, destination)
                    requestAnimationFrame(() => {
                      list.current
                        ?.querySelector<HTMLButtonElement>(
                          '[data-reorder-index="' + destination + '"] .reorder-handle',
                        )
                        ?.focus()
                    })
                  }}
                >
                  ⠿
                </button>
              ) : undefined,
              index,
            )}
          </div>
        ))}
      </div>
      <span className="sr-only" role="status">
        {announcement}
      </span>
    </>
  )
}
