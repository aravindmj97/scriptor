import { useEffect, useState } from 'react'
import { claudeStatus, saveClaude } from './claude.js'
import { Download, Sources } from './VoiceFiles.jsx'
import { voiceStatus } from './voicefiles.js'
import { setUpdateChecks, updateStatus } from './update.js'

export default function Settings({ onClose, onUpdate }) {
  const [saved, setSaved] = useState(null)
  const [key, setKey] = useState('')
  const [model, setModel] = useState('')
  const [prompt, setPrompt] = useState('')
  const show = (next) => (setSaved(next), setModel(next.model), setPrompt(next.prompt))
  useEffect(() => {
    claudeStatus().then((next) => next && show(next))
  }, [])

  const [voice, setVoice] = useState(false)
  useEffect(() => {
    voiceStatus().then((status) => setVoice(!!status))
  }, [])
  const [updates, setUpdates] = useState(null)
  const [message, setMessage] = useState('')
  useEffect(() => {
    updateStatus().then(setUpdates)
  }, [])
  const checkNow = async () => {
    setMessage('Checking…')
    const status = await updateStatus('now')
    if (status?.version) return onUpdate(status)
    setMessage(status?.error ?? (status?.packaged ? 'You have the latest version.' : 'Updates are checked in the installed app.'))
  }

  const save = async (e) => {
    e.preventDefault()
    await saveClaude({ key, model, prompt })
    onClose()
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form className="sheet settings" role="dialog" aria-label="Settings" onSubmit={save}>
        <h2>Settings</h2>
        {!saved ? (
          <p className="hint">Claude features are available in the desktop app.</p>
        ) : (
          <>
            <label>
              Claude API key
              <input autoFocus type="password" autoComplete="off" spellCheck="false" value={key} onChange={(e) => setKey(e.target.value)} placeholder={saved.hasKey ? 'A key is saved. Paste a new one to replace it.' : 'sk-ant-…'} />
            </label>
            <p className="hint">
              Create one at <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">platform.claude.com</a>. Usage is billed to your own account.
              {saved.stored ? ' The key is stored encrypted on this computer and is never put in backups.' : ' This computer has no system keyring, so the key is kept only until you quit Scriptor.'}
            </p>
            {saved.hasKey && (
              <button type="button" onClick={async () => (setKey(''), show(await saveClaude({ removeKey: true })))}>Remove saved key</button>
            )}
            <label>
              Model
              <select value={model} onChange={(e) => setModel(e.target.value)}>
                {Object.entries(saved.models).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label>
              Your instructions for Claude (optional)
              <textarea rows="6" maxLength="4000" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="For example: keep it short, use bullet points, put action items at the end." />
            </label>
            {prompt !== saved.template && (
              <button type="button" onClick={() => setPrompt(saved.template)}>Use the standard instructions</button>
            )}
            <p className="hint">Text is sent to Claude only when you press “Write note with Claude” or “Enhance with Claude”. Audio never leaves this computer.</p>
          </>
        )}
        {voice && (
          <>
            <h3>Voice files</h3>
            <div className="row wrap"><Download /></div>
            <Sources />
          </>
        )}
        {updates && (
          <>
            <h3>Updates</h3>
            <label className="check">
              <input type="checkbox" checked={updates.check} onChange={async (e) => setUpdates(await setUpdateChecks(e.target.checked))} />
              Look for a new version when Scriptor starts
            </label>
            <div className="row wrap">
              <button type="button" onClick={checkNow}>Check now</button>
              <span className="hint">Version {updates.current}. {message}</span>
            </div>
          </>
        )}
        <div className="row end">
          <button type="button" onClick={onClose}>Cancel</button>
          {saved && <button className="primary">Save</button>}
        </div>
      </form>
    </div>
  )
}

export function NeedKey({ onSettings, onClose }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="sheet spaces" role="alertdialog" aria-label="Claude API key needed">
        <h2>Claude API key needed</h2>
        <p>Add your own key in Settings to use this. Your note stays as it is.</p>
        <button autoFocus className="primary" onClick={onSettings}>Open Settings</button>
        <button className="ghost" onClick={onClose}>Not now</button>
      </div>
    </div>
  )
}
