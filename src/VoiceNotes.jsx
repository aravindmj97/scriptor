import { useEffect, useRef, useState } from 'react'
import { transcribe } from './speech.js'
import { haveVoice, useVoiceReady } from './voicefiles.js'
import { clock, MAX_SECONDS, toDataUrl } from './voice.js'

export function VoiceRecorder({ onDone, onBusy }) {
  const [seconds, setSeconds] = useState(null) // null when not recording
  const [error, setError] = useState('')
  const recorder = useRef(null)
  const alive = useRef(true)
  const timer = useRef(null)

  const stop = () => recorder.current?.state === 'recording' && recorder.current.stop()
  useEffect(() => {
    alive.current = true
    addEventListener('scriptor-hide', stop)
    return () => {
      removeEventListener('scriptor-hide', stop)
      alive.current = false
      clearInterval(timer.current)
      recorder.current?.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const start = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) return stream.getTracks().forEach((t) => t.stop())
      const media = new MediaRecorder(stream, { audioBitsPerSecond: 32000 })
      const chunks = []
      const began = Date.now()
      media.ondataavailable = (e) => chunks.push(e.data)
      media.onstop = async () => {
        clearInterval(timer.current)
        stream.getTracks().forEach((t) => t.stop())
        if (!alive.current) return
        const data = await toDataUrl(new Blob(chunks, { type: media.mimeType }))
        onDone({ id: crypto.randomUUID(), data, seconds: Math.max(1, Math.floor((Date.now() - began) / 1000)), text: '' })
        setSeconds(null)
        onBusy(false)
      }
      recorder.current = media
      media.start()
      setSeconds(0)
      onBusy(true)
      timer.current = setInterval(() => {
        const passed = (Date.now() - began) / 1000
        setSeconds(passed)
        if (passed >= MAX_SECONDS) stop()
      }, 500)
    } catch {
      setError('Microphone unavailable. Allow Scriptor in System Settings → Privacy & Security → Microphone.')
    }
  }

  return (
    <>
      <button type="button" className={seconds === null ? '' : 'recording'} onClick={seconds === null ? start : stop}>
        {seconds === null ? '⏺ Record voice note' : `■ Stop ${clock(seconds)}`}
      </button>
      {error && <span className="hint" role="alert">{error}</span>}
    </>
  )
}

// Recordings made in the browser do not state their length, which breaks seeking.
const findLength = (e) => {
  const audio = e.currentTarget
  if (Number.isFinite(audio.duration)) return
  audio.addEventListener('durationchange', () => Number.isFinite(audio.duration) && (audio.currentTime = 0), { once: true })
  audio.currentTime = 1e9
}

function VoiceNote({ voice, number, onText, onRemove, onInsert }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)
  const ready = useVoiceReady()

  const write = async () => {
    if (!(await haveVoice())) return
    setBusy(true)
    setError('')
    try {
      const text = await transcribe(await (await fetch(voice.data)).blob())
      if (text && !/^[\[(].*[\])]$/.test(text)) onText(text)
      else setError('No speech found in this recording.')
    } catch (e) {
      setError(`Could not transcribe: ${e.message}`)
    }
    setBusy(false)
  }

  return (
    <div className="voice">
      <div className="row wrap">
        <strong>Voice note {number}</strong>
        <small>{clock(voice.seconds)}</small>
        <audio controls src={voice.data} onLoadedMetadata={findLength} aria-label={`Voice note ${number}`} />
        <button type="button" onClick={write} disabled={busy || !ready} title={ready ? undefined : 'Download the voice files first'}>
          {busy ? 'Writing it down…' : voice.text ? 'Transcribe again' : 'Transcribe'}
        </button>
        {onInsert && voice.text && (
          <button type="button" onClick={() => onInsert(voice.text)}>
            Add text to note
          </button>
        )}
        {onRemove && (
          <button type="button" onClick={() => (asking ? onRemove() : setAsking(true))}>
            {asking ? 'Confirm remove' : 'Remove'}
          </button>
        )}
      </div>
      {voice.text && <p className="transcript">{voice.text}</p>}
      {error && <p className="hint" role="alert">{error}</p>}
    </div>
  )
}

// `onChange` saves transcripts and removals; without it (a backup file) text is only shown.
export default function VoiceNotes({ voices, onChange, removable, onInsert }) {
  const [shown, setShown] = useState({}) // transcripts that cannot be saved
  if (!voices.length) return null
  return (
    <div className="voices">
      {voices.map((v, i) => (
        <VoiceNote
          key={v.id}
          number={i + 1}
          voice={{ ...v, text: shown[v.id] ?? v.text }}
          onText={(text) => (onChange ? onChange((list) => list.map((x) => (x.id === v.id ? { ...x, text } : x))) : setShown((s) => ({ ...s, [v.id]: text })))}
          onRemove={removable ? () => onChange((list) => list.filter((x) => x.id !== v.id)) : undefined}
          onInsert={onInsert}
        />
      ))}
    </div>
  )
}
