import { useEffect, useRef, useState } from 'react'
import { toHtml } from './parse.js'
import { clean } from './sanitize.js'
import { parseTags } from './model.js'
import Dictate from './Dictate.jsx'
import { voiceNote } from './voicenote.js'
import FormatBar from './FormatBar.jsx'
import VoiceNotes, { VoiceRecorder } from './VoiceNotes.jsx'
import { voicesOf } from './voice.js'
import LookBar from './LookBar.jsx'
import { lookOf, themeFrom } from './look.js'

export const TEMPLATES = {
  Blank: ['', ''],
  Journal: ['Journal', 'Today I…\n\nGrateful for…\n\nTomorrow…'],
  Meeting: ['Meeting', 'Who:\n\nDiscussed:\n\nActions:'],
  Checklist: ['Checklist', '☐ \n☐ \n☐ '],
  Expenses: ['Expenses', '1. \n2. \n\nTotal: '],
}

export default function Editor({ note, template, onSave, onCancel }) {
  const [start] = useState(() => {
    const [title, text] = TEMPLATES[template] ?? TEMPLATES.Blank
    const date = template === 'Journal' ? ` · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''
    return note
      ? { title: note.raw.title ?? '', body: clean(note.body), tags: note.tags.join(', ') }
      : { title: title + date, body: text ? toHtml(text) : '', tags: '' }
  })
  const [title, setTitle] = useState(start.title)
  const [tags, setTags] = useState(start.tags)
  const [dirty, setDirty] = useState(false)
  const [look, setLook] = useState(() => lookOf(note?.raw.theme))
  const [asking, setAsking] = useState(false)
  const body = useRef(null)
  const [dictating, setDictating] = useState(false)
  const [recording, setRecording] = useState(false)
  const [voices, setVoices] = useState(() => voicesOf(note?.raw))
  const changeVoices = (change) => (setVoices(change), setDirty(true))
  const caret = useRef(null)

  // Dictated text goes where the cursor last was in the note.
  const rememberCaret = () => {
    const selection = getSelection()
    if (selection.rangeCount && body.current.contains(selection.anchorNode)) caret.current = selection.getRangeAt(0).cloneRange()
  }
  const restore = () => {
    body.current.focus()
    const range = caret.current && body.current.contains(caret.current.startContainer) ? caret.current : null
    const selection = getSelection()
    selection.removeAllRanges()
    if (range) selection.addRange(range)
    else {
      selection.selectAllChildren(body.current)
      selection.collapseToEnd()
    }
  }
  const apply = (command, value) => {
    restore()
    document.execCommand('styleWithCSS', false, true)
    document.execCommand(command, false, value)
    rememberCaret()
    setDirty(true)
  }
  const insert = (text) => {
    restore()
    document.execCommand('insertText', false, `${text} `)
    rememberCaret()
    setDirty(true)
  }

  useEffect(() => {
    body.current.innerHTML = start.body
  }, [start])

  useEffect(() => {
    if (!dirty) return
    const stop = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    addEventListener('beforeunload', stop)
    return () => removeEventListener('beforeunload', stop)
  }, [dirty])

  // Fills the title, text and tags from one spoken instruction, for you to check before saving.
  const speakNote = (text) => {
    const spoken = voiceNote(text)
    if (spoken.title) setTitle(spoken.title)
    if (spoken.tags.length) setTags((t) => parseTags(`${t},${spoken.tags.join(',')}`).join(', '))
    if (!body.current.innerText.trim()) body.current.innerHTML = ''
    body.current.insertAdjacentHTML('beforeend', clean(spoken.html))
    setDirty(true)
  }
  const save = () => {
    if (dictating || recording) return // wait for the words or the recording
    const html = clean(body.current.innerHTML)
    const empty = !title.trim() && !body.current.innerText.trim()
    if (empty && !voices.length) return onCancel()
    onSave({ voice: voices.length ? voices : undefined, title: title.trim() || (empty ? 'Voice note' : ''), body: html, tags: parseTags(tags), theme: themeFrom(look) })
  }
  const cancel = () => (dirty && !asking ? setAsking(true) : onCancel())
  return (
    <div
      className="overlay"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 's') {
          e.preventDefault()
          save()
        }
        if (e.key === 'Escape') cancel()
      }}
    >
      <div className="sheet editor" role="dialog" aria-label="Note editor" style={look.colour ? { borderColor: look.colour, borderTopWidth: 6 } : undefined}>
        <input autoFocus className="title-input" aria-label="Title" placeholder="Title" value={title} onChange={(e) => (setTitle(e.target.value), setDirty(true))} />
        <input aria-label="Tags" placeholder="Tags, separated by commas" value={tags} onChange={(e) => (setTags(e.target.value), setDirty(true))} />
        <LookBar look={look} onChange={(next) => (setLook(next), setDirty(true))} />
        <FormatBar apply={apply} />
        <div className="row wrap">
          <Dictate onText={insert} onBusy={setDictating} />
          <Dictate label="✨ Speak the whole note" onText={speakNote} onBusy={setDictating} />
          <VoiceRecorder onDone={(v) => changeVoices((list) => [...list, v])} onBusy={setRecording} />
          <span className="hint">Try “Title is Groceries. Description: milk, next point, eggs.” {navigator.userAgent.includes('Mac') ? '⌘' : 'Ctrl+'}S saves.</span>
        </div>
        <div
          ref={body}
          className="body writing"
          contentEditable
          role="textbox"
          aria-multiline="true"
          aria-label="Note"
          onInput={() => (rememberCaret(), setDirty(true))}
          onKeyUp={rememberCaret}
          onMouseUp={rememberCaret}
          onBlur={rememberCaret}
          onPaste={(e) => {
            e.preventDefault()
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
          }}
          onDrop={(e) => e.preventDefault()}
        />
        <VoiceNotes voices={voices} onChange={changeVoices} removable onInsert={insert} />
        <div className="row end">
          {asking && <span className="hint">Unsaved changes. Press Discard again to drop them.</span>}
          <button onClick={cancel}>{asking ? 'Discard' : 'Cancel'}</button>
          <button className="primary" onClick={save} disabled={dictating || recording}>Save</button>
        </div>
      </div>
    </div>
  )
}
