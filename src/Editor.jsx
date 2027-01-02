import { useEffect, useRef, useState } from 'react'
import { toHtml } from './parse.js'
import { clean } from './sanitize.js'
import { isHidden, parseTags } from './model.js'
import Dictate from './Dictate.jsx'
import { voiceNote } from './voicenote.js'
import FormatBar from './FormatBar.jsx'
import VoiceNotes, { VoiceRecorder } from './VoiceNotes.jsx'
import { voicesOf } from './voice.js'
import LookBar from './LookBar.jsx'
import { lookOf, themeFrom } from './look.js'
import { askClaude } from './claude.js'
import { draftBase } from './draft.js'
import { haveVoice, useVoiceReady } from './voicefiles.js'
import { GetVoice } from './VoiceFiles.jsx'
import { transcribe } from './speech.js'

export const TEMPLATES = {
  Blank: ['', ''],
  Journal: ['Journal', 'Today I…\n\nGrateful for…\n\nTomorrow…'],
  Meeting: ['Meeting', 'Who:\n\nDiscussed:\n\nActions:'],
  Checklist: ['Checklist', '☐ \n☐ \n☐ '],
  Expenses: ['Expenses', '1. \n2. \n\nTotal: '],
}

// Puts the cursor after the given number of characters, not counting line breaks.
function placeCaret(root, at) {
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node; (node = nodes.nextNode()); ) {
    const length = node.data.replace(/\n/g, '').length
    if (at > length) {
      at -= length
      continue
    }
    let offset = 0
    for (; at > 0; offset++) if (node.data[offset] !== '\n') at--
    getSelection().collapse(node, offset)
    node.parentElement.scrollIntoView({ block: 'center' })
    return
  }
}

// Old plain-text notes keep their line breaks in the editor.
const editable = (html) => (/<\w+/.test(html) ? clean(html) : clean(html).replace(/\r?\n/g, '<br>'))

export default function Editor({ note, template, at, enhance: enhanceNow, claude, knownTags, needKey, draft, onDraft, onSave, onCancel }) {
  const voiceReady = useVoiceReady()
  const [restored, setRestored] = useState(!!draft)
  const [saved] = useState(() => {
    const [title, text] = TEMPLATES[template] ?? TEMPLATES.Blank
    const date = template === 'Journal' ? ` · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''
    return note
      ? { title: note.raw.title ?? '', body: editable(note.body), tags: note.tags.join(', ') }
      : { title: title + date, body: text ? toHtml(text) : '', tags: '' }
  })
  // What the editor opens with: the draft if there is one, otherwise the saved note.
  const [start] = useState(() => (draft ? { title: draft.title, body: clean(draft.html), tags: draft.tags } : saved))
  const [title, setTitle] = useState(start.title)
  const [tags, setTags] = useState(start.tags)
  const [rev, setRev] = useState(0) // counts changes, so each one is kept in the draft
  const setDirty = () => setRev((r) => r + 1)
  const [look, setLook] = useState(() => lookOf(draft ? draft.theme : note?.raw.theme))
  const [asking, setAsking] = useState(false)
  const body = useRef(null)
  const [dictating, setDictating] = useState(false)
  const [recording, setRecording] = useState(false)
  // A transcript made from the reading view since the draft was kept is not lost.
  const [voices, setVoices] = useState(() => {
    const kept = voicesOf(note?.raw)
    return draft ? voicesOf({ voice: draft.voices }).map((v) => (v.text ? v : kept.find((k) => k.id === v.id) ?? v)) : kept
  })
  const changeVoices = (change) => (setVoices(change), setDirty())
  const caret = useRef(null)
  const [working, setWorking] = useState(false) // Claude is rewriting the note
  const [before, setBefore] = useState(null) // what Enhance replaced, for Undo
  const [problem, setProblem] = useState('')
  const alive = useRef(true)
  const asked = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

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
    setDirty()
  }
  const insert = (text) => {
    restore()
    document.execCommand('insertText', false, `${text} `)
    rememberCaret()
    setDirty()
  }

  useEffect(() => {
    body.current.innerHTML = start.body
    if (enhanceNow && !asked.current) {
      asked.current = true
      enhance()
    }
    if (at === undefined) return
    body.current.focus()
    placeCaret(body.current, at)
    rememberCaret()
  }, [start])

  // The draft is written shortly after each change, and at once when the window goes away.
  const done = useRef(false) // saved or discarded: nothing more to keep
  const keep = useRef(null)
  keep.current = () => {
    if (done.current || !rev) return
    const empty = !title.trim() && !body.current.innerText.trim() && !voices.length
    onDraft(empty ? null : { title, tags, html: clean(body.current.innerHTML), theme: themeFrom(look), voices, base: note && draftBase(note.raw), updated: Date.now() })
  }
  useEffect(() => {
    if (!rev) return
    const timer = setTimeout(() => keep.current(), 300)
    return () => clearTimeout(timer)
  }, [rev])
  useEffect(() => {
    const now = () => keep.current()
    addEventListener('beforeunload', now)
    addEventListener('scriptor-hide', now)
    return () => {
      removeEventListener('beforeunload', now)
      removeEventListener('scriptor-hide', now)
    }
  }, [])

  // Fills the title, text and tags from one spoken instruction, for you to check before saving.
  const speakNote = (text) => {
    const spoken = voiceNote(text)
    if (spoken.title) setTitle(spoken.title)
    if (spoken.tags.length) setTags((t) => parseTags(`${t},${spoken.tags.join(',')}`).join(', '))
    if (!body.current.innerText.trim()) body.current.innerHTML = ''
    body.current.insertAdjacentHTML('beforeend', clean(spoken.html))
    setDirty()
  }
  // Spoken words go to Claude, which returns a finished note to add here.
  const writeWithClaude = async (text) => {
    setProblem('')
    setWorking(true)
    try {
      const made = await askClaude({ recordings: [text], known: knownTags })
      if (!alive.current) return
      setTitle((t) => t.trim() || made.title)
      setTags((t) => parseTags(`${t},${made.tags.join(',')}`).join(', '))
      if (!body.current.innerText.trim()) body.current.innerHTML = ''
      body.current.insertAdjacentHTML('beforeend', clean(made.body))
      setDirty()
    } catch (e) {
      if (!alive.current) return
      insert(text) // the words are not lost when Claude cannot be reached
      setProblem(`${e.message} Your words were added as spoken.`)
    }
    setWorking(false)
  }

  // Rewrites the whole note, voice notes included, and keeps the old version for Undo.
  const enhance = async () => {
    if (!(await needKey())) return
    if (voices.some((v) => !v.text) && !(await haveVoice())) return
    if (note && isHidden(note) && !confirm('This note is hidden. Send its text to Claude?')) return
    setProblem('')
    setWorking(true)
    try {
      const heard = []
      for (const voice of voices) {
        const words = voice.text || (await transcribe(await (await fetch(voice.data)).blob()))
        heard.push({ ...voice, text: /^[\[(].*[\])]$/.test(words) ? '' : words })
      }
      if (!alive.current) return
      if (heard.length) changeVoices((list) => list.map((v) => heard.find((h) => h.id === v.id) ?? v))
      const old = { title, tags, html: body.current.innerHTML }
      const recordings = heard.map((v) => v.text).filter(Boolean)
      if (!title.trim() && !body.current.innerText.trim() && !recordings.length) throw new Error('There is nothing to enhance yet.')
      const made = await askClaude({ title, tags, body: clean(old.html), recordings, known: knownTags })
      if (!alive.current) return
      setTitle(made.title)
      setTags(parseTags(made.tags.join(',')).join(', '))
      body.current.innerHTML = clean(made.body)
      setBefore(old)
      setDirty()
    } catch (e) {
      if (!alive.current) return
      setProblem(e.message)
    }
    setWorking(false)
  }
  const undo = () => {
    setTitle(before.title)
    setTags(before.tags)
    body.current.innerHTML = before.html
    setBefore(null)
    setDirty()
  }

  const save = () => {
    if (dictating || recording || working) return // wait for the words or the recording
    const html = clean(body.current.innerHTML)
    const empty = !title.trim() && !body.current.innerText.trim()
    if (empty && !voices.length) return discard()
    done.current = true
    onSave({ voice: voices.length ? voices : undefined, title: title.trim() || (empty ? 'Voice note' : ''), body: html, tags: parseTags(tags), theme: themeFrom(look) })
  }
  // Closing keeps the draft. Only discarding throws it away.
  const close = () => {
    keep.current()
    done.current = true
    onCancel()
  }
  const discard = () => {
    done.current = true
    onDraft(null)
    onCancel()
  }
  // Goes back to the saved note, dropping the restored draft.
  const revert = () => {
    setTitle(saved.title)
    setTags(saved.tags)
    setLook(lookOf(note.raw.theme))
    setVoices(voicesOf(note.raw))
    body.current.innerHTML = saved.body
    setRev(0)
    setBefore(null)
    setRestored(false)
    onDraft(null)
  }
  return (
    <div
      className="overlay"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 's') {
          e.preventDefault()
          save()
        }
        if (e.key === 'Escape') close()
      }}
    >
      <div className="sheet editor" role="dialog" aria-label="Note editor" style={look.colour ? { borderColor: look.colour, borderTopWidth: 6 } : undefined}>
        {restored && (
          <p className="peek">
            Unsaved draft restored.
            {note && <button type="button" onClick={revert} disabled={working}>Discard draft</button>}
          </p>
        )}
        <input autoFocus disabled={working} className="title-input" aria-label="Title" placeholder="Title" value={title} onChange={(e) => (setTitle(e.target.value), setDirty())} />
        <input disabled={working} aria-label="Tags" placeholder="Tags, separated by commas" value={tags} onChange={(e) => (setTags(e.target.value), setDirty())} />
        <LookBar look={look} onChange={(next) => (setLook(next), setDirty())} />
        <FormatBar apply={apply} />
        <div className="row wrap">
          {!voiceReady && <GetVoice />}
          <Dictate onText={insert} onBusy={setDictating} />
          <Dictate label="✨ Speak the whole note" onText={speakNote} onBusy={setDictating} />
          {claude && (
            <>
              <Dictate label="✨ Write note with Claude" busyLabel="Claude is writing…" before={needKey} onText={writeWithClaude} onBusy={setDictating} />
              <button type="button" onClick={enhance} disabled={working || dictating || recording}>
                {working ? 'Claude is working…' : '✨ Enhance with Claude'}
              </button>
              {before && <button type="button" onClick={undo}>Undo Claude’s changes</button>}
            </>
          )}
          <VoiceRecorder onDone={(v) => changeVoices((list) => [...list, v])} onBusy={setRecording} />
          <span className="hint">Try “Title is Groceries. Description: milk, next point, eggs.” {navigator.userAgent.includes('Mac') ? '⌘' : 'Ctrl+'}S saves.</span>
        </div>
        {problem && <p className="hint" role="alert">{problem}</p>}
        <div
          ref={body}
          className="body writing"
          contentEditable={!working}
          role="textbox"
          aria-multiline="true"
          aria-label="Note"
          onInput={() => (rememberCaret(), setDirty())}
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
          {note ? (
            <button onClick={close} title="Your changes are kept as a draft">Cancel</button>
          ) : (
            <>
              {asking && <span className="hint">This deletes what you wrote.</span>}
              <button onClick={() => (asking || (!rev && !restored) ? discard() : setAsking(true))}>{asking ? 'Confirm discard' : 'Discard'}</button>
              <button onClick={close} title="Kept as a draft">Close</button>
            </>
          )}
          <button className="primary" onClick={save} disabled={dictating || recording || working}>Save</button>
        </div>
      </div>
    </div>
  )
}
