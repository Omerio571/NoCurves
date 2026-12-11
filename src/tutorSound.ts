import { tutorAudio } from './config/audio.ts'

let context: AudioContext | undefined
let output: GainNode | undefined
let tutorVolume = 0

export function isTutorAudioReady() {
  return context?.state === 'running'
}

// Call from a pointer or keyboard gesture so browsers can unlock Web Audio.
export async function unlockTutorAudio() {
  try {
    if (!context) {
      context = new AudioContext()
      output = context.createGain()
      output.gain.value = tutorVolume * tutorAudio.gain
      const filter = context.createBiquadFilter()
      filter.frequency.value = tutorAudio.filterFrequency
      output.connect(filter).connect(context.destination)
    }
    if (context.state !== 'running') await context.resume()
    return context.state === 'running'
  } catch {
    return false
  }
}

export function setTutorAudioVolume(volume: number) {
  tutorVolume = volume
  if (context && output) output.gain.setValueAtTime(volume * tutorAudio.gain, context.currentTime)
}

export function playTutorSyllable(index: number) {
  if (context?.state !== 'running' || !output) return
  const time = context.currentTime
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = 'square'
  oscillator.frequency.value = tutorAudio.notes[index % tutorAudio.notes.length] * tutorAudio.pitch
  envelope.gain.setValueAtTime(0, time)
  envelope.gain.linearRampToValueAtTime(1, time + tutorAudio.attack)
  envelope.gain.exponentialRampToValueAtTime(0.01, time + tutorAudio.duration)
  oscillator.connect(envelope).connect(output)
  oscillator.start(time)
  oscillator.stop(time + tutorAudio.duration)
  oscillator.onended = () => {
    oscillator.disconnect()
    envelope.disconnect()
  }
}
