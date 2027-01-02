import { useEffect, useRef, useState } from 'react'
import { speak, VOICES, warmVoice } from './speech.js'
import { haveVoice, useVoiceReady } from './voicefiles.js'
import { GetVoice } from './VoiceFiles.jsx'

// Short phrases, cut at sentence ends and then commas, so the voice starts at once.
export const phrases = (text) =>
  text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((p) => p.replace(/[*_☐]+/g, ' ').trim())
    .flatMap((p) => (p.length <= 90 ? [p] : p.split(/(?<=[,;:])\s+/)))
    .flatMap((p) => p.match(/.{1,90}(\s|$)|\S+?(\s|$)/g) ?? [])
    .map((p) => p.trim())
    .filter((p) => /[\p{L}\p{N}]/u.test(p))

const SPEEDS = { 0.85: 'Slow', 1: 'Natural', 1.15: 'Brisk', 1.3: 'Fast' }

export default function ReadAloud({ getText }) {
  const [speaker, setSpeaker] = useState(() => (VOICES[localStorage.getItem('speaker')] ? localStorage.getItem('speaker') : 'af_heart'))
  const [speed, setSpeed] = useState(() => (SPEEDS[localStorage.getItem('speed')] ? Number(localStorage.getItem('speed')) : 1))
  const [state, setState] = useState('idle') // idle | loading | playing | paused
  const [error, setError] = useState('')
  const reading = useRef(null)
  const voice = useVoiceReady()

  useEffect(() => {
    const quiet = () => (reading.current?.stop(), setState('idle'))
    addEventListener('scriptor-hide', quiet)
    return () => {
      removeEventListener('scriptor-hide', quiet)
      reading.current?.stop()
    }
  }, [])

  const stop = () => {
    reading.current?.stop()
    setState('idle')
  }
  const play = async () => {
    if (!(await haveVoice())) return
    const parts = phrases(getText())
    if (!parts.length) return
    setError('')
    setState('loading')
    reading.current = speak(parts, speaker, speed, {
      onStart: () => setState((s) => (s === 'loading' ? 'playing' : s)),
      onEnd: () => setState('idle'),
      onError: (message) => (setState('idle'), setError(`Could not read aloud: ${message}`)),
    })
  }
  const pause = () => {
    if (state === 'paused') reading.current.resume()
    else reading.current.pause()
    setState(state === 'paused' ? 'playing' : 'paused')
  }

  return (
    <div className="listen">
      {state === 'idle' ? (
        <button onClick={play} onPointerEnter={warmVoice} onFocus={warmVoice} disabled={!voice} title={voice ? undefined : 'Download the voice files first'}>▶ Listen</button>
      ) : (
        <>
          <button onClick={pause} disabled={state === 'loading'}>
            {state === 'loading' ? 'Preparing voice…' : state === 'paused' ? '▶ Resume' : '❚❚ Pause'}
          </button>
          <button onClick={stop}>■ Stop</button>
        </>
      )}
      <select aria-label="Voice" value={speaker} onChange={(e) => (stop(), setSpeaker(e.target.value), localStorage.setItem('speaker', e.target.value))}>
        {Object.entries(VOICES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <select aria-label="Reading speed" value={speed} onChange={(e) => (stop(), setSpeed(Number(e.target.value)), localStorage.setItem('speed', e.target.value))}>
        {Object.keys(SPEEDS).sort((a, b) => a - b).map((s) => <option key={s} value={s}>{SPEEDS[s]}</option>)}
      </select>
      {!voice && <GetVoice />}
      {error && <span className="hint" role="alert">{error}</span>}
    </div>
  )
}
