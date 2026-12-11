import assert from 'node:assert/strict'
import test from 'node:test'
import { load, newWorkspace, removeSandboxWorkspace, save } from '../src/storage.ts'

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
