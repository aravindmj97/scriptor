import { useEffect, useState } from 'react'
import { downloadVoiceFiles, voiceStatus } from './voicefiles.js'

export const Sources = () => (
  <p className="hint">
    Models: <a href="https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX" target="_blank" rel="noreferrer">Kokoro-82M</a> for reading
    aloud (Apache-2.0) and <a href="https://huggingface.co/onnx-community/whisper-base.en" target="_blank" rel="noreferrer">Whisper base.en</a> by
    OpenAI for dictation (MIT). Downloaded from Scriptor’s GitHub page; they then run on this computer.
  </p>
)

// Shown beside greyed-out voice buttons.
export const GetVoice = () => (
  <button type="button" onClick={() => dispatchEvent(new Event('scriptor-need-voice'))}>
    ⬇ Download voice files
  </button>
)

// Download button with progress, used by the pop-up and by Settings.
export function Download({ onReady }) {
  const [status, setStatus] = useState(null)
  useEffect(() => {
    voiceStatus().then(setStatus)
  }, [])
  useEffect(() => {
    if (status?.state !== 'downloading') return
    const timer = setInterval(async () => setStatus(await voiceStatus()), 700)
    return () => clearInterval(timer)
  }, [status?.state])
  useEffect(() => {
    if (status?.ready) onReady?.()
  }, [status?.ready])

  if (!status) return null
  if (status.ready) return <p className="hint">Voice files are installed.</p>
  return (
    <>
      <button type="button" className="primary" disabled={status.state === 'downloading'} onClick={async () => setStatus(await downloadVoiceFiles())}>
        {status.state === 'downloading' ? `Downloading… ${status.percent}%` : `Download (${status.megabytes} MB)`}
      </button>
      {status.error && <p className="hint" role="alert">{status.error}</p>}
    </>
  )
}

export default function VoiceFiles({ onClose }) {
  const [ready, setReady] = useState(false)
  return (
    <div className="overlay" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="sheet spaces" role="alertdialog" aria-label="Voice files">
        <h2>{ready ? 'Voice features are ready' : 'Download voice files?'}</h2>
        <p>
          {ready
            ? 'You can now use Listen, Dictate and transcription.'
            : 'Listen, Dictate and transcription need two speech models. Notes work without them. A download carries on if you close this.'}
        </p>
        <Download onReady={() => setReady(true)} />
        <Sources />
        <button autoFocus className="ghost" onClick={onClose}>{ready ? 'Close' : 'Skip for now'}</button>
      </div>
    </div>
  )
}
