import { useEffect, useRef, useState } from 'react'
import { transcribe } from './speech.js'
import { haveVoice, useVoiceReady } from './voicefiles.js'

// Record, then turn the recording into text on this Mac.
export default function Dictate({ onText, onBusy, label = '🎙 Dictate', busyLabel = 'Writing it down…', before }) {
  const [state, setState] = useState('idle') // idle | recording | writing
  const [error, setError] = useState('')
  const voice = useVoiceReady()
  const recorder = useRef(null)
  const alive = useRef(true)

  const release = () => recorder.current?.stream.getTracks().forEach((t) => t.stop())
  useEffect(() => {
    alive.current = true
    // Closing the window ends a recording; its words still arrive in the open note.
    const finish = () => recorder.current?.state === 'recording' && recorder.current.stop()
    addEventListener('scriptor-hide', finish)
    return () => {
      removeEventListener('scriptor-hide', finish)
      alive.current = false
      release()
    }
  }, [])

  const change = (next) => (setState(next), onBusy(next !== 'idle'))

  const start = async () => {
    setError('')
    if (!(await haveVoice()) || (before && !(await before()))) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) return stream.getTracks().forEach((t) => t.stop())
      const media = new MediaRecorder(stream)
      const chunks = []
      media.ondataavailable = (e) => chunks.push(e.data)
      media.onstop = async () => {
        release()
        if (!alive.current) return
        change('writing')
        try {
          const text = await transcribe(new Blob(chunks, { type: media.mimeType }))
          if (!alive.current) return
          if (text && !/^[\[(].*[\])]$/.test(text)) await onText(text)
          else setError('I did not catch any speech.')
        } catch (e) {
          setError(`Could not transcribe: ${e.message}`)
        }
        change('idle')
      }
      recorder.current = media
      media.start()
      change('recording')
    } catch {
      setError('Microphone unavailable. Allow Scriptor in System Settings → Privacy & Security → Microphone.')
    }
  }

  return (
    <>
      <button
        type="button"
        className={state === 'recording' ? 'recording' : ''}
        disabled={state === 'writing' || !voice}
        title={voice ? undefined : 'Download the voice files first'}
        onMouseDown={(e) => e.preventDefault()}
        onClick={state === 'recording' ? () => recorder.current.stop() : start}
      >
        {state === 'recording' ? '■ Stop recording' : state === 'writing' ? busyLabel : label}
      </button>
      {error && <span className="hint" role="alert">{error}</span>}
    </>
  )
}
