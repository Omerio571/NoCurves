let activeSpeech: SpeechSynthesisUtterance | undefined

export function localTutorVoice(voices: SpeechSynthesisVoice[], language: string) {
  const english = voices.filter((voice) => voice.localService && /^en(?:-|$)/i.test(voice.lang))
  return (
    english.find((voice) => voice.lang.toLowerCase() === language.toLowerCase()) ??
    english.find((voice) => voice.default) ??
    english[0]
  )
}

export function spokenTutorText(text: string) {
  return text
    .replace(
      /([a-zA-Z])([₁₂₃])/g,
      (_, letter, subscript: string) => letter + ' sub ' + ('₁₂₃'.indexOf(subscript) + 1),
    )
    .replace(/−/g, ' minus ')
    .replace(/×/g, ' times ')
    .replace(/·/g, ' dot ')
    .replace(/√/g, ' square root of ')
    .replace(/²/g, ' squared ')
    .replace(/ᵀ/g, ' transpose ')
    .replace(/λ/g, ' lambda ')
    .replace(/=/g, ' equals ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function tutorReadingTime(text = '') {
  return 1100 + spokenTutorText(text).split(/\s+/).length * 440
}

export function ownsTutorSpeech(utterance?: SpeechSynthesisUtterance) {
  return Boolean(utterance && activeSpeech === utterance)
}

export function stopTutorSpeech(utterance?: SpeechSynthesisUtterance) {
  if (!ownsTutorSpeech(utterance)) return
  activeSpeech = undefined
  window.speechSynthesis.cancel()
}

export function startTutorSpeech(utterance: SpeechSynthesisUtterance) {
  stopTutorSpeech(activeSpeech)
  activeSpeech = utterance
  // Some engines retain a paused queue even after cancel().
  window.speechSynthesis.resume()
  window.speechSynthesis.speak(utterance)
}
