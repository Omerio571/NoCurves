import { useEffect, useState } from 'react'
import { isTutorAudioReady, setTutorAudioVolume, unlockTutorAudio } from './tutorSound.ts'

export function useTutorAudio(muted: boolean, volume: number) {
  const [ready, setReady] = useState(isTutorAudioReady)
  useEffect(() => {
    setTutorAudioVolume(muted ? 0 : volume)
  }, [muted, volume])

  useEffect(() => {
    if (muted) return
    let active = true
    const events = ['click', 'keydown'] as const
    const removeListeners = () =>
      events.forEach((event) => window.removeEventListener(event, resume, true))
    function resume() {
      void unlockTutorAudio().then((unlocked) => {
        if (!active || !unlocked) return
        setReady(true)
      })
    }

    events.forEach((event) => window.addEventListener(event, resume, true))
    const browser = navigator as Navigator & {
      getAutoplayPolicy?: (type: 'audiocontext') => string
    }
    if (
      isTutorAudioReady() ||
      navigator.userActivation?.hasBeenActive ||
      browser.getAutoplayPolicy?.('audiocontext') === 'allowed'
    )
      resume()
    return () => {
      active = false
      removeListeners()
    }
  }, [muted])

  return ready && !muted
}
