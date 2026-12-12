import { useEffect, useState } from 'react'
import { loadSandbox, newWorkspace, removeSandboxWorkspace, saveSandbox } from './storage.ts'
import type { Workspace } from './storage.ts'

const emptyWorkspace: Workspace = { id: '', title: '', objects: [], equations: [] }

export function useWorkspace() {
  const [data, setData] = useState(loadSandbox)
  const [saved, setSaved] = useState(true)
  const workspace = data.workspaces.find((item) => item.id === data.sandbox) ?? emptyWorkspace
  useEffect(() => {
    setSaved(saveSandbox(data))
  }, [data])

  function updateWorkspace(change: (workspace: Workspace) => Workspace) {
    setData((current) => ({
      ...current,
      workspaces: current.workspaces.map((item) =>
        item.id === current.sandbox ? change(item) : item,
      ),
    }))
  }
  function addWorkspace(copy?: Omit<Workspace, 'id'>, title?: string, categoryId?: string) {
    const blank = newWorkspace(title ?? (copy ? copy.title + ' example' : ''))
    setData((current) => {
      const names = new Set(current.workspaces.map((item) => item.title))
      let number = current.workspaces.length + 1
      while (names.has('Workspace ' + number)) number += 1
      const next = {
        ...blank,
        ...copy,
        id: blank.id,
        title: blank.title || 'Workspace ' + number,
        categoryId,
      }
      return {
        ...current,
        mode: 'sandbox',
        sandbox: next.id,
        workspaces: [...current.workspaces, next],
      }
    })
  }

  function renameWorkspace(id: string, title: string) {
    const name = title.trim()
    if (!name) return
    setData((current) => ({
      ...current,
      workspaces: current.workspaces.map((item) =>
        item.id === id ? { ...item, title: name } : item,
      ),
    }))
  }

  function createWorkspaceCategory(name: string) {
    const label = name.trim()
    const normalized = label.toLowerCase()
    if (
      !label ||
      normalized === 'all workspaces' ||
      normalized === 'uncategorized' ||
      data.workspaceCategories?.some((item) => item.name.toLowerCase() === normalized)
    )
      return
    const category = { id: crypto.randomUUID(), name: label }
    setData((current) => ({
      ...current,
      workspaceCategories: [...(current.workspaceCategories ?? []), category],
    }))
    return category.id
  }

  function moveWorkspace(id: string, categoryId?: string) {
    setData((current) => ({
      ...current,
      workspaces: current.workspaces.map((item) =>
        item.id === id ? { ...item, categoryId } : item,
      ),
    }))
  }

  function deleteWorkspace(id: string) {
    setData((current) => removeSandboxWorkspace(current, id))
  }
  return {
    data,
    setData,
    saved,
    workspace,
    updateWorkspace,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
    createWorkspaceCategory,
    moveWorkspace,
  }
}
