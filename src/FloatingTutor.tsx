import { useLayoutEffect, useRef, useState } from 'react'
import type { ComponentProps, PointerEvent } from 'react'
import { Tutor } from './Tutor.tsx'
import { constrainTutorPosition } from './tutorPosition.ts'
import type { TutorPosition } from './tutorPosition.ts'
import './floatingTutor.css'

type Props = ComponentProps<typeof Tutor> & {
  savedPosition?: TutorPosition
  savePosition: (position: TutorPosition) => void
  minimized: boolean
  setMinimized: (minimized: boolean) => void
}

export function FloatingTutor({
  savedPosition,
  savePosition,
  minimized,
  setMinimized,
  ...tutor
}: Props) {
  const panel = useRef<HTMLElement>(null)
  const drag = useRef<{ pointer: number; x: number; y: number }>(undefined)
  const [preview, setPreview] = useState<TutorPosition>()
  const [position, setPosition] = useState<TutorPosition>()
  const restore = useRef<HTMLButtonElement>(null)
  const minimize = useRef<HTMLButtonElement>(null)
  const focusAfterToggle = useRef(false)
  const target = preview ?? savedPosition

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
  }, [target, minimized])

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
    if (event.button !== 0 || drag.current) return
    const rect = panel.current!.getBoundingClientRect()
    drag.current = {
      pointer: event.pointerId,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (current?.pointer === event.pointerId) {
      setPreview(clamp({ x: event.clientX - current.x, y: event.clientY - current.y }))
    }
  }

  function finish(event: PointerEvent<HTMLButtonElement>, canceled = false) {
    const current = drag.current
    if (current?.pointer !== event.pointerId) return
    drag.current = undefined
    setPreview(undefined)
    if (!canceled)
      savePosition(clamp({ x: event.clientX - current.x, y: event.clientY - current.y }))
  }

  return (
    <aside
      aria-label="Professor Lambda"
      className={minimized ? 'floating-tutor minimized' : 'floating-tutor'}
      ref={panel}
      style={position ? { left: position.x, top: position.y } : undefined}
    >
      <div className="floating-tutor-toolbar" hidden={minimized}>
        <button
          type="button"
          className="tutor-drag-handle"
          aria-label="Move Professor Lambda with arrow keys or drag"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={(event) => finish(event)}
          onPointerCancel={(event) => finish(event, true)}
          onLostPointerCapture={(event) => finish(event, true)}
          onKeyDown={(event) => {
            const offset = {
              ArrowLeft: [-16, 0],
              ArrowRight: [16, 0],
              ArrowUp: [0, -16],
              ArrowDown: [0, 16],
            }[event.key]
            if (!offset || !position) return
            event.preventDefault()
            savePosition(clamp({ x: position.x + offset[0], y: position.y + offset[1] }))
          }}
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
      </div>
      {minimized && (
        <button
          type="button"
          className="restore-tutor"
          ref={restore}
          onClick={() => toggle(false)}
          aria-label="Restore Professor Lambda"
        />
      )}
    </aside>
  )
}
