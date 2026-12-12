import assert from 'node:assert/strict'
import test from 'node:test'
import {
  load,
  loadSandbox,
  newWorkspace,
  removeSandboxWorkspace,
  save,
  saveSandbox,
} from '../src/storage.ts'

test('deleting the active and final Sandbox workspaces preserves other saved data after reload', (context) => {
  let stored
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => stored,
      setItem: (_key, value) => {
        stored = value
      },
    },
  })
  context.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const starting = load()
  const retained = newWorkspace('Keep this workspace')
  const homework = { questions: [], progress: { example: 'complete' } }
  const data = {
    ...starting,
    mode: 'sandbox-picker',
    homework,
    workspaces: [...starting.workspaces, retained],
  }
  const oneRemaining = removeSandboxWorkspace(data, starting.sandbox)
  assert.equal(oneRemaining.sandbox, retained.id)
  assert.deepEqual(oneRemaining.workspaces, [retained])
  assert.equal(data.workspaces.length, 2)

  const noneRemaining = removeSandboxWorkspace(oneRemaining, retained.id)
  assert.ok(save(noneRemaining))
  const reloaded = load()
  assert.deepEqual(reloaded.workspaces, [])
  assert.equal(reloaded.sandbox, undefined)
  assert.equal(reloaded.mode, 'sandbox-picker')
  assert.deepEqual(reloaded.homework, homework)
  assert.deepEqual(reloaded.lessons, data.lessons)
})

test('Full Sandbox copies existing workspaces once and preserves the full edition save', (context) => {
  const stored = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
    },
  })
  context.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const original = {
    ...load(),
    mode: 'lesson',
    theme: 'dark',
    workspaceCategories: [{ id: 'test', name: 'Examples' }],
  }
  assert.ok(save(original))
  const migrated = loadSandbox()
  assert.equal(migrated.mode, 'sandbox-picker')
  assert.deepEqual(migrated.workspaces, original.workspaces)
  assert.deepEqual(migrated.workspaceCategories, original.workspaceCategories)
  assert.equal(migrated.theme, 'dark')
  assert.ok(saveSandbox(removeSandboxWorkspace(migrated, migrated.sandbox)))
  assert.deepEqual(loadSandbox().workspaces, [])
  assert.deepEqual(load(), { ...original, dragPrecision: 0, homework: undefined })
})
