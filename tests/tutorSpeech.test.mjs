import assert from 'node:assert/strict'
import test from 'node:test'
import {
  localTutorVoice,
  ownsTutorSpeech,
  spokenTutorText,
  startTutorSpeech,
  stopTutorSpeech,
} from '../src/tutorSpeech.ts'

test('the tutor prefers a local voice and never selects a cloud voice', () => {
  const remote = { lang: 'en-CA', localService: false, default: true }
  const english = { lang: 'en-US', localService: true }
  const canadian = { lang: 'en-CA', localService: true }
  assert.equal(localTutorVoice([remote, english, canadian], 'en-CA'), canadian)
  assert.equal(localTutorVoice([remote, english], 'en-CA'), english)
  assert.equal(localTutorVoice([remote], 'en-CA'), undefined)
})

test('common math symbols are spoken as words', () => {
  assert.equal(
    spokenTutorText('u₁ × v₂ = √λ²'),
    'u sub 1 times v sub 2 equals square root of lambda squared',
  )
})

test('moving between tutors replaces the old speech without letting it cancel the new cue', () => {
  const previous = globalThis.window
  const calls = []
  const first = { text: 'first cue' }
  const second = { text: 'second cue' }
  globalThis.window = {
    speechSynthesis: {
      resume: () => calls.push('resume'),
      speak: (utterance) => calls.push(utterance.text),
      cancel: () => calls.push('cancel'),
    },
  }
  try {
    startTutorSpeech(first)
    startTutorSpeech(second)
    stopTutorSpeech(first)
    assert.equal(ownsTutorSpeech(second), true)
    stopTutorSpeech(second)
    assert.deepEqual(calls, ['resume', 'first cue', 'cancel', 'resume', 'second cue', 'cancel'])
  } finally {
    globalThis.window = previous
  }
})
