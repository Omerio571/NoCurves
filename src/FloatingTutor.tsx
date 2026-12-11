import { useLayoutEffect, useRef, useState } from 'react'
import type { ComponentProps, KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { Tutor } from './Tutor.tsx'
import { constrainTutorPosition, resizeTutorFromCorner } from './tutorPosition.ts'
import type { TutorPosition, TutorSize } from './tutorPosition.ts'
import './floatingTutor.css'

type Props = ComponentProps<typeof Tutor> & {
  children?: ReactNode
  savedPosition?: TutorPosition
  savePosition: (position: TutorPosition) => void
  savedSize?: TutorSize
  saveSize: (position: TutorPosition, size: TutorSize) => void
  minimized: boolean
  setMinimized: (minimized: boolean) => void
}

export function FloatingTutor({
  children,
  savedPosition,
  savePosition,
  savedSize,
  saveSize,
  minimized,
  setMinimized,
  ...tutor
}: Props) {
  const panel = useRef<HTMLElement>(null)
  const drag = useRef<{
    pointer: number
    offset: TutorPosition
    origin: TutorPosition
    moved: boolean
  }>(undefined)
  const dragged = useRef(false)
  const sizing = useRef<{ pointer: number; start: TutorPosition; rect: DOMRect }>(undefined)
  const [sizePreview, setSizePreview] = useState<ReturnType<typeof resizeTutorFromCorner>>()
  const [preview, setPreview] = useState<TutorPosition>()
  const [position, setPosition] = useState<TutorPosition>()
  const restore = useRef<HTMLButtonElement>(null)
  const minimize = useRef<HTMLButtonElement>(null)
  const focusAfterToggle = useRef(false)
  const target = sizePreview?.position ?? preview ?? savedPosition
  const size = minimized ? undefined : (sizePreview?.size ?? savedSize)

  function clamp(next: TutorPosition) {
    const rect = panel.current?.getBoundingClientRect()
    return constrainTutorPosition(
      next,
      { width: document.documentElement.clientWidth, height: window.innerHeight },
      rect ?? { width: 0, height: 0 },
    )
  }

  useLayoutEffect(() => {
    const element = panel.current
    if (!element) return
    const resize = () => {
      const rect = element.getBoundingClientRect()
      const next = target ?? {
        x: document.documentElement.clientWidth - rect.width - 16,
        y: window.innerHeight - rect.height - 16,
      }
      setPosition(clamp(next))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [target, minimized, size])

  useLayoutEffect(() => {
    if (!focusAfterToggle.current) return
    focusAfterToggle.current = false
    const control = minimized ? restore.current : minimize.current
    control?.focus()
  }, [minimized])

  function toggle(next: boolean) {
    focusAfterToggle.current = true
    setMinimized(next)
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || drag.current || sizing.current) return
    const rect = panel.current!.getBoundingClientRect()
    dragged.current = false
    drag.current = {
      pointer: event.pointerId,
      offset: { x: event.clientX - rect.left, y: event.clientY - rect.top },
      origin: { x: event.clientX, y: event.clientY },
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (current?.pointer !== event.pointerId) return
    current.moved ||=
      Math.hypot(event.clientX - current.origin.x, event.clientY - current.origin.y) >= 5
    if (current.moved) {
      setPreview(
        clamp({ x: event.clientX - current.offset.x, y: event.clientY - current.offset.y }),
      )
    }
  }

  function finish(event: PointerEvent<HTMLButtonElement>, canceled = false) {
    const current = drag.current
    if (current?.pointer !== event.pointerId) return
    drag.current = undefined
    setPreview(undefined)
    dragged.current = current.moved
    if (!canceled && current.moved)
      savePosition(
        clamp({ x: event.clientX - current.offset.x, y: event.clientY - current.offset.y }),
      )
  }

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const offset = {
      ArrowLeft: [-16, 0],
      ArrowRight: [16, 0],
      ArrowUp: [0, -16],
      ArrowDown: [0, 16],
    }[event.key]
    if (!offset || !position) return
    event.preventDefault()
    savePosition(clamp({ x: position.x + offset[0], y: position.y + offset[1] }))
  }

  function resized(rect: DOMRect, width: number, height: number) {
    return resizeTutorFromCorner({ x: rect.right, y: rect.bottom }, { width, height })
  }

  function resizePointer(event: PointerEvent<HTMLButtonElement>, done = false) {
    const current = sizing.current
    if (current?.pointer !== event.pointerId) return
    const next = resized(
      current.rect,
      current.rect.width + current.start.x - event.clientX,
      current.rect.height + current.start.y - event.clientY,
    )
    if (done) {
      sizing.current = undefined
      setSizePreview(undefined)
      saveSize(next.position, next.size)
    } else setSizePreview(next)
  }

  function cancelResize(event: PointerEvent<HTMLButtonElement>) {
    if (sizing.current?.pointer !== event.pointerId) return
    sizing.current = undefined
    setSizePreview(undefined)
  }

  return (
    <aside
      aria-label="Professor Lambda"
      className={minimized ? 'floating-tutor minimized' : 'floating-tutor'}
      ref={panel}
      style={{ left: position?.x, top: position?.y, width: size?.width, height: size?.height }}
    >
      <div className="floating-tutor-toolbar" hidden={minimized}>
        <button
          type="button"
          className="tutor-resize-handle"
          aria-label="Resize Professor Lambda with arrow keys or drag"
          title="Drag the corner to resize"
          onPointerDown={(event) => {
            if (event.button !== 0 || drag.current || sizing.current || !panel.current) return
            sizing.current = {
              pointer: event.pointerId,
              start: { x: event.clientX, y: event.clientY },
              rect: panel.current.getBoundingClientRect(),
            }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => resizePointer(event)}
          onPointerUp={(event) => resizePointer(event, true)}
          onPointerCancel={cancelResize}
          onLostPointerCapture={cancelResize}
          onKeyDown={(event) => {
            const rect = panel.current?.getBoundingClientRect()
            const delta = {
              ArrowLeft: [16, 0],
              ArrowRight: [-16, 0],
              ArrowUp: [0, 16],
              ArrowDown: [0, -16],
            }[event.key]
            if (!rect || !delta) return
            event.preventDefault()
            const next = resized(rect, rect.width + delta[0], rect.height + delta[1])
            saveSize(next.position, next.size)
          }}
        >
          ⤡
        </button>
        <button
          type="button"
          className="tutor-drag-handle"
          aria-label="Move Professor Lambda with arrow keys or drag"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={(event) => finish(event)}
          onPointerCancel={(event) => finish(event, true)}
          onLostPointerCapture={(event) => finish(event, true)}
          onKeyDown={moveWithKeys}
        >
          ⠿ Move tutor
        </button>
        <button
          type="button"
          ref={minimize}
          onClick={() => toggle(true)}
          aria-label="Minimize Professor Lambda"
        >
          −
        </button>
      </div>
      <div className="floating-tutor-body">
        <Tutor {...tutor} playbackPaused={minimized || tutor.playbackPaused} />
        {children && <div hidden={minimized}>{children}</div>}
      </div>
      {minimized && (
        <button
          type="button"
          className="restore-tutor"
          ref={restore}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={(event) => finish(event)}
          onPointerCancel={(event) => finish(event, true)}
          onLostPointerCapture={(event) => finish(event, true)}
          onKeyDown={moveWithKeys}
          onClick={(event) => {
            if (!event.detail || !dragged.current) toggle(false)
          }}
          aria-label="Restore Professor Lambda"
        />
      )}
    </aside>
  )
}
