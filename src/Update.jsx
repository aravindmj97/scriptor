import { useEffect, useState } from 'react'
import { installUpdate, updateStatus } from './update.js'

export default function Update({ version, canInstall, onClose }) {
  const [busy, setBusy] = useState(false)
  const [percent, setPercent] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!busy) return
    const timer = setInterval(async () => setPercent((await updateStatus())?.percent ?? 0), 700)
    return () => clearInterval(timer)
  }, [busy])

  const update = async () => {
    setBusy(true)
    setError('')
    const result = await installUpdate()
    if (result?.opened) return onClose()
    if (result?.restarting) return
    setError(result?.error ?? 'The update could not be installed.')
    setBusy(false)
  }

  return (
    <div className="overlay">
      <div className="sheet spaces" role="alertdialog" aria-label="Update available">
        <h2>Scriptor {version} is available</h2>
        <p>
          {canInstall
            ? 'Update now downloads it, installs it and reopens Scriptor. Your notes, drafts and settings stay.'
            : 'This copy cannot replace itself, so the download page will open.'}
        </p>
        {error && <p className="hint" role="alert">{error}</p>}
        <button autoFocus className="primary" onClick={update} disabled={busy}>
          {!busy ? (canInstall ? 'Update now' : 'Open download page') : percent < 100 ? `Downloading… ${percent}%` : 'Installing…'}
        </button>
        <button className="ghost" onClick={onClose} disabled={busy}>Later</button>
      </div>
    </div>
  )
}
