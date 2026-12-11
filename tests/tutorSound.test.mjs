import assert from 'node:assert/strict'
import test from 'node:test'
import { tutorAudio } from '../src/config/audio.ts'
import { isTutorAudioReady, setTutorAudioVolume, unlockTutorAudio } from '../src/tutorSound.ts'

test('tutor audio retains the chosen gain and reuses one context after unlocking', async () => {
  const original = globalThis.AudioContext
  let contexts = 0
  let resumes = 0
  let gain
  globalThis.AudioContext = class {
    state = 'suspended'

    constructor() {
      contexts++
    }

    createGain() {
      gain = {
        value: 1,
        setValueAtTime(value) {
          this.value = value
        },
      }
      return { gain, connect: (filter) => filter }
    }

    createBiquadFilter() {
      return { frequency: {}, connect() {} }
    }

    async resume() {
      resumes++
      this.state = 'running'
    }
  }
  try {
    setTutorAudioVolume(0.35)
    assert.equal(isTutorAudioReady(), false)
    assert.equal(await unlockTutorAudio(), true)
    assert.equal(gain.value, 0.35 * tutorAudio.gain)
    assert.equal(await unlockTutorAudio(), true)
    assert.deepEqual([contexts, resumes], [1, 1])
    setTutorAudioVolume(0)
    assert.equal(gain.value, 0)
  } finally {
    globalThis.AudioContext = original
  }
})
