// Talks to electron/voicefiles.js. In a plain browser there is no such route.
import { useEffect, useState } from 'react'

const ask = async (options) => {
  try {
    const res = await fetch('/__models', options)
    return res.headers.get('content-type')?.includes('json') ? await res.json() : null
  } catch {
    return null
  }
}

export const voiceStatus = () => ask()
export const downloadVoiceFiles = () => ask({ method: 'POST' })

// True when the voice features can run. Otherwise asks the app to offer the download.
export async function haveVoice() {
  const status = await voiceStatus()
  if (!status || status.ready) return true
  dispatchEvent(new Event('scriptor-need-voice'))
  return false
}

// Whether the voice buttons can be used yet. Looks again until the files have arrived.
let known = false
export function useVoiceReady() {
  const [ready, setReady] = useState(known)
  useEffect(() => {
    if (ready) return
    let timer
    let gone = false
    const look = async () => {
      const status = await voiceStatus()
      if (gone) return
      if (!status || status.ready) setReady((known = true))
      else timer = setTimeout(look, 1500)
    }
    look()
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [ready])
  return ready
}
