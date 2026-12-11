import { useEffect, useState } from 'react'
import { load, newWorkspace, save } from './storage.ts'
import type { Saved, Workspace } from './storage.ts'
import { lessons } from './lessons.ts'

export function useWorkspace() {
  const [data, setData] = useState(load)
  const [saved, setSaved] = useState(true)
  const lesson = lessons[data.lesson]
  const lessonState = data.lessons[data.lesson]
  const inLesson = data.mode === 'lesson'
  const workspace = inLesson
    ? lessonState.workspace
    : data.workspaces.find((item) => item.id === data.sandbox)!
  useEffect(() => {
    setSaved(save(data))
  }, [data])

  function changeMode(mode: Saved['mode']) {
    if (mode === data.mode) return
    setData((current) => ({ ...current, mode }))
  }
  function updateWorkspace(change: (workspace: Workspace) => Workspace) {
    setData((current) =>
      current.mode === 'lesson'
        ? {
            ...current,
            lessons: current.lessons.map((item, i) =>
              i === current.lesson ? { ...item, workspace: change(item.workspace) } : item,
            ),
          }
        : {
            ...current,
            workspaces: current.workspaces.map((item) =>
              item.id === current.sandbox ? change(item) : item,
            ),
          },
    )
  }
  function addWorkspace(copy?: Omit<Workspace, 'id'>, title?: string) {
    const blank = newWorkspace(
      title ?? (copy ? copy.title + ' example' : 'Workspace ' + (data.workspaces.length + 1)),
    )
    const next = copy ? { ...copy, id: blank.id, title: blank.title } : blank
    setData((current) => ({
      ...current,
      mode: 'sandbox',
      sandbox: next.id,
      workspaces: [...current.workspaces, next],
    }))
  }
  return {
    data,
    setData,
    saved,
    lesson,
    lessonState,
    inLesson,
    workspace,
    changeMode,
    updateWorkspace,
    addWorkspace,
  }
}
