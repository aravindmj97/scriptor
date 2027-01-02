import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from './icons.jsx'
import { clean } from './sanitize.js'
import { isHidden, toMarkdown, words } from './model.js'
import { headerTone, lookOf } from './look.js'
import { download, savePdf, toPage } from './export.js'
import { day } from './format.js'
import ReadAloud from './ReadAloud.jsx'
import VoiceNotes from './VoiceNotes.jsx'

const SORTS = {
  newest: ['Newest', (a, b) => (b.date ?? 0) - (a.date ?? 0)],
  oldest: ['Oldest', (a, b) => (a.date ?? 0) - (b.date ?? 0)],
  title: ['A to Z', (a, b) => a.title.localeCompare(b.title)],
}

function Highlight({ text, query }) {
  if (!query) return text
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
  return parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))
}

function snippet(text, query) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1
  return at > 40 ? '…' + text.slice(at - 30, at + 100) : text.slice(0, 130)
}

export default function NotesView({ notes, spaces, readOnly, selected, onSelect, actions, searchRef, claude, drafts }) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [filter, setFilter] = useState('all') // all | pinned | trash | #tag
  const [size, setSize] = useState(() => Number(localStorage.getItem('size')) || 16)
  const [revealed, setRevealed] = useState(null)
  const [focus, setFocus] = useState(false)
  const [copied, setCopied] = useState(false)
  const body = useRef(null)
  const [exportError, setExportError] = useState('')

  const tags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags))].sort(), [notes])
  const list = useMemo(() => {
    const q = query.toLowerCase()
    return notes
      .filter((n) => (filter === 'trash' ? n.deleted : !n.deleted))
      .filter((n) => (filter === 'pinned' ? n.pinned : filter.startsWith('#') ? n.tags.includes(filter.slice(1)) : true))
      .filter((n) => !q || `${n.title} ${n.text} ${n.tags.join(' ')} ${n.voices.map((v) => v.text).join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => b.pinned - a.pinned || SORTS[sort][1](a, b))
  }, [notes, query, sort, filter])

  // A note opened from elsewhere is shown even if the current filter leaves it out.
  const note = notes.find((n) => n.id === selected) ?? list[0]
  const masked = note && isHidden(note) && revealed !== note.id
  const html = useMemo(() => (note ? clean(note.body) : ''), [note?.body])

  useEffect(() => localStorage.setItem('size', size), [size])
  useEffect(() => {
    setCopied(false)
    setRevealed((r) => (r === note?.id ? r : null))
    document.querySelector('.card.active')?.scrollIntoView({ block: 'nearest' })
  }, [note?.id])

  useEffect(() => {
    const onKey = (e) => {
      if (document.querySelector('.overlay') || e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'SELECT') return
      if (e.key === 'Escape') {
        setQuery('')
        setFocus(false)
        searchRef.current?.blur()
      }
      if (e.key === '/' && e.target !== searchRef.current) {
        e.preventDefault()
        searchRef.current?.focus()
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const next = list[list.findIndex((n) => n.id === note?.id) + (e.key === 'ArrowDown' ? 1 : -1)]
        if (next) onSelect(next.id)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const copy = async () => {
    await navigator.clipboard.writeText(body.current.innerText)
    setCopied(true)
  }
  // Double-click the text to edit, with the cursor after the word that was clicked.
  const editHere = (e) => {
    if (readOnly || note.deleted || masked || e.target.closest('a')) return
    const selection = getSelection()
    let at
    if (selection.rangeCount && body.current.contains(selection.focusNode)) {
      const before = document.createRange()
      before.selectNodeContents(body.current)
      before.setEnd(selection.getRangeAt(0).endContainer, selection.getRangeAt(0).endOffset)
      at = before.toString().replace(/\n/g, '').length // line breaks are stored differently in the editor
    }
    actions.edit(note.id, at)
  }
  const exportAs = async (kind) => {
    const name = note.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'note'
    setExportError('')
    try {
      if (kind === 'md') download(`${name}.md`, toMarkdown(note), 'text/markdown')
      else if (kind === 'html') download(`${name}.html`, await toPage(note), 'text/html')
      else await savePdf(`${name}.pdf`, await toPage(note))
    } catch (e) {
      setExportError(`Could not export: ${e.message}`)
    }
  }
  const look = note ? lookOf(note.raw.theme) : null

  const [tone, setTone] = useState('dark')
  useEffect(() => {
    let current = true
    if (look?.header) headerTone(look.header).then((t) => current && setTone(t), () => current && setTone('dark'))
    return () => {
      current = false
    }
  }, [look?.header])

  return (
    <div className={focus ? 'notes focus' : 'notes'}>
      <section className="list">
        <label className="search">
          <Icon name="search" />
          <input ref={searchRef} type="search" placeholder="Search notes  ( / )" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="chips">
          {[['all', 'All'], ['pinned', 'Pinned'], ['trash', 'Trash'], ...tags.map((t) => [`#${t}`, `#${t}`])].map(([key, label]) => (
            <button key={key} className={filter === key ? 'chip on' : 'chip'} onClick={() => (setFilter(key), onSelect(null))}>
              {label}
            </button>
          ))}
        </div>
        <div className="row between">
          <span className="hint">{list.length} notes</span>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, [label]]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </div>
        <ul>
          {list.map((n) => (
            <li key={n.id}>
              <button className={n.id === note?.id ? 'card active' : 'card'} onClick={() => onSelect(n.id)}>
                <strong>
                  {n.pinned && <Icon name="pin" />}
                  <Highlight text={n.title} query={query} />
                </strong>
                <span className="snippet">{isHidden(n) && revealed !== n.id ? '•••••• hidden' : <Highlight text={snippet(n.text, query)} query={query} />}</span>
                <time>{day(n)}{n.voices.length > 0 && ` · 🎙 ${n.voices.length}`}{drafts?.has(n.id) && ' · draft'}</time>
              </button>
            </li>
          ))}
          {!list.length && <li className="hint center">No notes here.</li>}
        </ul>
      </section>

      <article className="reader">
        {note ? (
          <div className="sheet" key={note.id} style={{ fontSize: size, ...(look.colour && { borderColor: look.colour, borderTopWidth: 6 }) }}>
            {look.header && (
              <div className={`note-header ${tone}`}>
                <img src={look.header} alt="" />
                <h2>{note.title}</h2>
              </div>
            )}
            <div className="toolbar end">
              <button onClick={() => setSize((s) => Math.max(13, s - 1))} aria-label="Smaller text">A−</button>
              <button onClick={() => setSize((s) => Math.min(28, s + 1))} aria-label="Larger text">A+</button>
              <button onClick={() => setFocus((f) => !f)}>{focus ? 'Show list' : 'Focus'}</button>
              <button onClick={copy} disabled={masked}>{copied ? 'Copied' : 'Copy'}</button>
              <select aria-label="Export" value="" disabled={masked} onChange={(e) => exportAs(e.target.value)}>
                <option value="" disabled>Export…</option>
                <option value="pdf">PDF</option>
                <option value="html">Web page (HTML)</option>
                <option value="md">Markdown</option>
              </select>
              {!readOnly && !note.deleted && (
                <>
                  <button onClick={() => actions.edit(note.id)} disabled={masked}>Edit</button>
                  {claude && <button onClick={() => actions.enhance(note.id)} disabled={masked}>✨ Enhance with Claude</button>}
                  <button onClick={() => actions.patch(note.id, { pinned: !note.pinned })}>{note.pinned ? 'Unpin' : 'Pin'}</button>
                  <button onClick={() => (actions.patch(note.id, { hidden: !isHidden(note) }), setRevealed(null))}>{isHidden(note) ? 'Never hide' : 'Always hide'}</button>
                  <button onClick={() => actions.duplicate(note.id)}>Duplicate</button>
                  {spaces.length > 0 && (
                    <select aria-label="Move to workspace" value={note.workspace} onChange={(e) => actions.move(note.id, e.target.value)}>
                      <option value="">No workspace</option>
                      {spaces.map((w) => <option key={w}>{w}</option>)}
                    </select>
                  )}
                </>
              )}
              {!readOnly && <button onClick={() => actions.trash(note.id, !note.deleted)}>{note.deleted ? 'Restore' : 'Trash'}</button>}
            </div>
            {drafts?.has(note.id) && !masked && (
              <p className="peek">
                You have unsaved changes in a draft.
                <button onClick={() => actions.edit(note.id)}>Continue editing</button>
              </p>
            )}
            {exportError && <p className="hint" role="alert">{exportError}</p>}
            {!look.header && <h2>{note.title}</h2>}
            <p className="meta">
              {day(note)}
              {note.date && `, ${note.date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`}
              {` · ${words(note)} words · ${Math.max(1, Math.round(words(note) / 200))} min read`}
              {note.deleted && ' · in Trash'}
              {note.tags.map((t) => <span key={t} className="tag">#{t}</span>)}
            </p>
            {!masked && isHidden(note) && (
              <p className="peek">
                Shown until you open another note.
                <button onClick={() => setRevealed(null)}>Hide again</button>
              </p>
            )}
            {!masked && <ReadAloud key={`${note.id}:${note.body.length}`} getText={() => `${note.title}.\n${body.current.innerText}`} />}
            {!masked && (
              <VoiceNotes
                voices={note.voices}
                onChange={readOnly ? undefined : (change) => actions.patch(note.id, { voice: change(note.voices) })}
              />
            )}
            <div className="mask">
              <div ref={body} className={`body${masked ? ' blurred' : ''}${/<\w+/.test(note.body) ? '' : ' plain'}`} inert={masked} onDoubleClick={editHere} dangerouslySetInnerHTML={{ __html: html }} />
              {masked && (
                <button className="primary reveal" onClick={() => setRevealed(note.id)}>
                  <Icon name="eye" /> Reveal
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="hint center">Nothing to show.</p>
        )}
      </article>
    </div>
  )
}
