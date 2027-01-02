import { useEffect, useRef, useState } from 'react'
import Dictate from './Dictate.jsx'
import { voiceNote } from './voicenote.js'
import { toHtml, toPlain } from './parse.js'

const KEY = navigator.userAgent.includes('Mac') ? '⌘' : 'Ctrl+'

// The small window the global shortcut opens. The main window owns the notebook, so
// the note is handed to it and this form waits for it to confirm the save.
function Form() {
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [tags, setTags] = useState([])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const titleBox = useRef(null)

  useEffect(() => titleBox.current.focus(), [])
  useEffect(() => {
    const need = () => setStatus('Download the voice files first: open Scriptor, then Settings.')
    addEventListener('scriptor-need-voice', need)
    return () => removeEventListener('scriptor-need-voice', need)
  }, [])

  const speak = (spoken) => {
    const note = voiceNote(spoken)
    if (note.title) setTitle(note.title)
    if (note.tags.length) setTags(note.tags)
    const lines = note.html.replace(/<li>/g, '• ').replace(/<\/li>|<\/p>\n/g, '\n').replace(/<br>\n/g, '\n')
    setText((old) => [old, toPlain(lines).trim()].filter(Boolean).join('\n'))
  }

  const save = () => {
    if (busy || (!title.trim() && !text.trim())) return
    const channel = new BroadcastChannel('scriptor')
    const failed = setTimeout(() => (channel.close(), setStatus('Scriptor is still starting. Try again in a moment.')), 2000)
    channel.onmessage = ({ data }) => {
      if (data.type !== 'saved') return
      clearTimeout(failed)
      channel.close()
      window.close()
    }
    channel.postMessage({ type: 'add-note', note: { title: title.trim() || text.trim().split('\n')[0].slice(0, 40), body: toHtml(text), tags } })
  }

  return (
    <div
      className="quick"
      onKeyDown={(e) => {
        if (e.key === 'Escape') window.close()
        if ((e.metaKey || e.ctrlKey) && (e.key === 'Enter' || e.key === 's')) (e.preventDefault(), save())
      }}
    >
      <h1 className="wordmark">Quick note</h1>
      <input ref={titleBox} aria-label="Title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea aria-label="Note" placeholder="Type, or press Speak and say: “Title is Groceries. Description: milk, next point, eggs.”" value={text} onChange={(e) => setText(e.target.value)} />
      {tags.length > 0 && <p className="hint">Tags: {tags.join(', ')}</p>}
      {status && <p className="hint" role="alert">{status}</p>}
      <div className="row between">
        <Dictate label="🎙 Speak" onText={speak} onBusy={setBusy} />
        <div className="row">
          <button onClick={() => window.close()}>Close</button>
          <button className="primary" onClick={save} disabled={busy} title={`${KEY}Enter`}>Save note</button>
        </div>
      </div>
    </div>
  )
}

export default function QuickNote() {
  useEffect(() => {
    document.documentElement.dataset.theme = localStorage.getItem('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  }, [])
  return <Form />
}
