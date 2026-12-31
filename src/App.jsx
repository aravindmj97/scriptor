import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { backupName, formatTime, parseBackup, parseTasks, toFile } from './parse.js'
import { readNotebook, writeNotebook } from './notebook.js'
import { mergeBook, views } from './model.js'
import { Icon } from './icons.jsx'
import appIcon from '../build/icon.svg'
import Editor from './Editor.jsx'
import NotesView from './NotesView.jsx'
import Palette from './Palette.jsx'
import { Calendar, Home, Insights, Tasks } from './Views.jsx'

const NAV = [['home', 'Home'], ['notes', 'Notes'], ['calendar', 'Calendar'], ['tasks', 'Tasks'], ['insights', 'Insights']]
const MINE = 'My notes'

const readFile = (raw) => ({ notes: parseBackup(raw).map((n) => n.raw), tasks: parseTasks(raw) })

export default function App() {
  const [files, setFiles] = useState([])
  const [backup, setBackup] = useState(null) // a backup file, read only
  const [mine, setMine] = useState(null) // { notes, tasks, dirty }
  const [view, setView] = useState('home')
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null) // { id } or { template }
  const [palette, setPalette] = useState(false)
  const [toast, setToast] = useState(null) // { text, undo }
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  const picker = useRef(null)
  const searchRef = useRef(null)
  const book = useRef(null) // latest notebook, so quick successive changes do not overwrite each other

  const say = useCallback((text, undo) => setToast({ text, undo }), [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  const commit = async (change, dirty = true) => {
    const next = { ...book.current, ...change, dirty }
    book.current = next
    setMine(next)
    try {
      await writeNotebook(next)
      return true
    } catch (e) {
      say(`Could not save: ${e.message}`)
      return false
    }
  }

  const refreshFiles = async () => {
    const names = await (await fetch('/__backups')).json()
    setFiles(names)
    return names
  }

  // First run copies the newest backup into My notes; after that the database is the source.
  useEffect(() => {
    const start = async () => {
      const names = await refreshFiles().catch(() => [])
      let stored = await readNotebook()
      if (!stored) {
        stored = { notes: [], tasks: [], dirty: false }
        if (names[0]) Object.assign(stored, readFile(await (await fetch(`/__backups/${encodeURIComponent(names[0])}`)).text()))
        await writeNotebook(stored)
      }
      book.current = { tasks: [], ...stored }
      setMine(book.current)
    }
    start().catch((e) => say(`Could not open My notes: ${e.message}`))
  }, [say])

  const open = (id) => {
    setSelected(id)
    setView('notes')
  }
  const go = (next) => {
    setView(next)
    setSelected(null)
  }
  const showMine = () => {
    setBackup(null)
    go('home')
  }

  const load = (name, raw) => {
    try {
      setBackup({ name, ...readFile(raw) })
      go('notes')
    } catch (e) {
      say(`${name}: ${e.message}`)
    }
  }
  const openLocal = async (name) => {
    const res = await fetch(`/__backups/${encodeURIComponent(name)}`)
    if (res.ok) load(name, await res.text())
    else say(`Could not read ${name}`)
  }
  const openFile = async (file) => file && !editing && load(file.name, await file.text())

  const newNote = (template = 'Blank') => {
    if (!book.current || editing) return
    setBackup(null)
    setEditing({ template })
  }

  const patch = (id, change) => commit({ notes: book.current.notes.map((n, i) => (i === id ? { ...n, ...change } : n)) })

  const actions = {
    edit: (id) => setEditing({ id }),
    patch,
    trash: async (id, deleted) => {
      await patch(id, { isDeleted: deleted ? 1 : 0 })
      setSelected(null)
      say(deleted ? 'Moved to Trash' : 'Restored', () => patch(id, { isDeleted: deleted ? 0 : 1 }))
    },
    duplicate: async (id) => {
      const source = book.current.notes[id]
      const notes = [...book.current.notes, { ...source, title: `${source.title} (copy)`, timeStamp: formatTime(new Date()), pinned: false }]
      if (await commit({ notes })) setSelected(notes.length - 1)
    },
  }

  const save = async (fields) => {
    const { id } = editing
    const old = book.current.notes[id]
    const entry = { ...old, ...fields, timeStamp: formatTime(new Date()), isDeleted: 0 }
    const notes = old ? book.current.notes.map((n, i) => (i === id ? entry : n)) : [...book.current.notes, entry]
    if (await commit({ notes })) {
      open(old ? id : notes.length - 1)
      setEditing(null)
    }
  }

  const backUp = async () => {
    const saved = book.current
    if (!saved) return
    const name = backupName(new Date())
    const res = await fetch(`/__backups/${encodeURIComponent(name)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: toFile(saved.notes, saved.tasks) })
    if (!res.ok) return say('Could not write the backup file. Wait a second and try again.')
    if (book.current === saved) await commit({}, false)
    await refreshFiles()
    say(`Saved ${name}`)
  }

  const importBackup = async () => {
    const merged = mergeBook(book.current, backup)
    const added = merged.notes.length - book.current.notes.length
    const tasks = merged.tasks.length - book.current.tasks.length
    if ((added || tasks) && !(await commit(merged))) return
    showMine()
    say(added || tasks ? `Added ${added} notes and ${tasks} tasks` : 'My notes already has all of these')
  }

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || editing) return
      const key = e.key.toLowerCase()
      const run = key === 'k' ? () => setPalette((p) => !p) : key === 'n' ? () => newNote() : key === 'b' ? backUp : NAV[Number(key) - 1] ? () => go(NAV[Number(key) - 1][0]) : null
      if (!run) return
      e.preventDefault()
      run()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const current = backup ?? mine
  const notes = useMemo(() => views(current?.notes ?? []), [current?.notes])
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')

  const commands = palette
    ? [
        { key: 'new', label: 'New note', kind: '⌘N', run: () => newNote() },
        { key: 'journal', label: 'New journal entry', kind: 'action', run: () => newNote('Journal') },
        { key: 'backup', label: 'Back up My notes', kind: '⌘B', run: backUp },
        { key: 'theme', label: 'Switch light / dark', kind: 'action', run: toggleTheme },
        ...NAV.map(([key, label], i) => ({ key, label: `Go to ${label}`, kind: `⌘${i + 1}`, run: () => go(key) })),
        ...notes.filter((n) => !n.deleted).map((n) => ({ key: `note${n.id}`, label: n.title, kind: 'note', run: () => open(n.id) })),
      ]
    : []

  // Home and Tasks belong to My notes; a backup file only has notes to browse.
  const shown = backup && (view === 'home' || view === 'tasks') ? 'notes' : view

  return (
    <div
      className="app"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        openFile(e.dataTransfer.files[0])
      }}
    >
      <nav>
        <img className="logo" src={appIcon} alt="Scriptor" draggable="false" />
        {NAV.filter(([key]) => !backup || (key !== 'home' && key !== 'tasks')).map(([key, label]) => (
          <button key={key} className={shown === key ? 'on' : ''} onClick={() => go(key)} title={label}>
            <Icon name={key} />
            <span>{label}</span>
          </button>
        ))}
        <button className="end" onClick={toggleTheme} title="Light / dark">
          <Icon name="moon" />
          <span>Theme</span>
        </button>
      </nav>

      <div className="main">
        <header>
          <h1 className="wordmark">Scriptor</h1>
          <select aria-label="Notes to show" value={!backup ? MINE : files.includes(backup.name) ? backup.name : 'other'} onChange={(e) => (e.target.value === MINE ? showMine() : openLocal(e.target.value))}>
            <option value={MINE}>{MINE}</option>
            {backup && !files.includes(backup.name) && <option value="other">{backup.name}</option>}
            <optgroup label="Backup files (read only)">
              {files.map((f) => <option key={f}>{f}</option>)}
            </optgroup>
          </select>
          <span className="grow" />
          <button onClick={() => setPalette(true)}><Icon name="search" /> ⌘K</button>
          <button onClick={() => picker.current.click()}><Icon name="folder" /> Open</button>
          {backup ? (
            <button className="primary" onClick={importBackup} disabled={!mine}>Add to My notes</button>
          ) : (
            <button onClick={backUp} disabled={!mine}><Icon name="save" /> Back up{mine?.dirty ? ' •' : ''}</button>
          )}
          <input
            ref={picker}
            type="file"
            accept=".txt,.json,text/plain,application/json"
            hidden
            onChange={(e) => {
              openFile(e.target.files[0])
              e.target.value = ''
            }}
          />
        </header>

        <main>
          {!current ? (
            <p className="hint center">Opening your notes…</p>
          ) : shown === 'home' ? (
            <Home notes={notes} tasks={mine.tasks} dirty={mine.dirty} onTasks={(tasks) => commit({ tasks })} onOpen={open} onNew={newNote} onBackUp={backUp} go={go} />
          ) : shown === 'notes' ? (
            <NotesView key={backup?.name ?? MINE} notes={notes} readOnly={!!backup} selected={selected} onSelect={setSelected} actions={actions} searchRef={searchRef} />
          ) : shown === 'calendar' ? (
            <Calendar key={backup?.name ?? MINE} notes={notes} onOpen={open} />
          ) : shown === 'tasks' ? (
            <div className="page narrow">
              <h2>Tasks</h2>
              <Tasks tasks={mine.tasks} onChange={(tasks) => commit({ tasks })} />
            </div>
          ) : (
            <Insights notes={notes} onOpen={open} />
          )}
        </main>
      </div>

      {current && !editing && (
        <button className="fab" onClick={() => newNote()} aria-label="New note" title="New note (⌘N)">
          <Icon name="plus" />
        </button>
      )}
      {editing && <Editor note={editing.id === undefined ? null : views(mine.notes)[editing.id]} template={editing.template} onSave={save} onCancel={() => setEditing(null)} />}
      {palette && <Palette commands={commands} onClose={() => setPalette(false)} />}
      {toast && (
        <div className="toast" role="status">
          {toast.text}
          {toast.undo && <button onClick={() => (toast.undo(), setToast(null))}>Undo</button>}
        </div>
      )}
    </div>
  )
}
