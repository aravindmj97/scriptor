import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { backupName, formatTime, isFullBackup, parseBackup, parseTasks, parseWorkspaces, toFile } from './parse.js'
import { readDrafts, readNotebook, writeDrafts, writeNotebook } from './notebook.js'
import { draftFor } from './draft.js'
import Drafts from './Drafts.jsx'
import { mergeBook, renameWorkspace, views, workspaceNames } from './model.js'
import { Icon } from './icons.jsx'
import appIcon from '../build/icon.svg'
import Editor from './Editor.jsx'
import Settings, { NeedKey } from './Settings.jsx'
import { claudeStatus } from './claude.js'
import Update from './Update.jsx'
import { updateStatus } from './update.js'
import VoiceFiles from './VoiceFiles.jsx'
import { voiceStatus } from './voicefiles.js'
import Help from './Help.jsx'
import Workspaces from './Workspaces.jsx'
import { loadFonts } from './fonts.js'
import NotesView from './NotesView.jsx'
import Palette from './Palette.jsx'
import { Calendar, Home, Insights, Tasks } from './Views.jsx'

const NAV = [['home', 'Home'], ['notes', 'Notes'], ['calendar', 'Calendar'], ['tasks', 'Tasks'], ['insights', 'Insights']]
const MINE = 'My notes'
const ALL = 'all:'
const MANAGE = 'manage:'

const readFile = (raw) => ({ notes: parseBackup(raw).map((n) => n.raw), tasks: parseTasks(raw), workspaces: parseWorkspaces(raw) })

export default function App() {
  const [files, setFiles] = useState([])
  const [backup, setBackup] = useState(null) // a backup file, read only
  const [mine, setMine] = useState(null) // { notes, tasks, dirty }
  const [view, setView] = useState('home')
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null) // { id } or { template }
  const [claude, setClaude] = useState(false) // true in the desktop app
  const [asking, setAsking] = useState(null) // 'key' or 'settings'
  useEffect(() => {
    claudeStatus().then((s) => setClaude(!!s))
  }, [])
  // True when a key is set; otherwise says so and offers the way to Settings.
  const needKey = async () => {
    if ((await claudeStatus())?.hasKey) return true
    setAsking('key')
    return false
  }
  const [drafts, setDrafts] = useState({})
  const draftsRef = useRef({})
  const [listing, setListing] = useState(false) // the Drafts window
  const saveDraft = (key, draft) => {
    const next = { ...draftsRef.current }
    if (draft) next[key] = draft
    else delete next[key]
    draftsRef.current = next
    setDrafts(next)
    writeDrafts(next).catch((e) => say(`Could not keep the draft: ${e.message}`))
  }
  const [update, setUpdate] = useState(null) // a newer version, once found
  const [updating, setUpdating] = useState(false) // its window is showing
  const offer = (status) => {
    if (!status?.version) return
    setUpdate(status)
    setUpdating(true)
  }
  useEffect(() => {
    updateStatus('auto').then(offer)
  }, [])
  const [voiceOffer, setVoiceOffer] = useState(false)
  useEffect(() => {
    const offerVoice = () => setVoiceOffer(true)
    addEventListener('scriptor-need-voice', offerVoice)
    // Offered once at the first start; after a skip, only when a voice feature is used.
    voiceStatus().then((status) => {
      if (!status || status.ready || localStorage.getItem('voiceOffered')) return
      localStorage.setItem('voiceOffered', '1')
      offerVoice()
    })
    return () => removeEventListener('scriptor-need-voice', offerVoice)
  }, [])
  const [palette, setPalette] = useState(false)
  const [help, setHelp] = useState(false)
  const [space, setSpace] = useState(() => localStorage.getItem('workspace') ?? '') // '' shows all notes
  const [managing, setManaging] = useState(false)
  const [choosing, setChoosing] = useState(false) // what to back up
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

  // Imported fonts are needed to show notes that use them.
  useEffect(() => {
    loadFonts().catch(() => {})
  }, [])

  // First run copies the newest backup into My notes; after that the database is the source.
  useEffect(() => {
    const start = async () => {
      const names = await refreshFiles().catch(() => [])
      let stored = await readNotebook()
      if (!stored) {
        stored = { notes: [], tasks: [], workspaces: [], dirty: false }
        const seed = names.find(isFullBackup) ?? names[0]
        if (seed) Object.assign(stored, readFile(await (await fetch(`/__backups/${encodeURIComponent(seed)}`)).text()))
        await writeNotebook(stored)
      }
      draftsRef.current = (await readDrafts()) ?? {}
      setDrafts(draftsRef.current)
      book.current = { tasks: [], workspaces: [], ...stored }
      setMine(book.current)
    }
    start().catch((e) => say(`Could not open My notes: ${e.message}`))
  }, [say])

  // Notes arriving from the quick note window.
  useEffect(() => {
    const channel = new BroadcastChannel('scriptor')
    channel.onmessage = async ({ data }) => {
      if (data.type !== 'add-note' || !book.current) return
      const space = localStorage.getItem('workspace')
      const inSpace = space && workspaceNames(book.current).includes(space)
      const note = { ...(inSpace && { workspace: space }), ...data.note, timeStamp: formatTime(new Date()), isDeleted: 0 }
      if (await commit({ notes: [...book.current.notes, note] })) {
        channel.postMessage({ type: 'saved' })
        say(`Added “${note.title}”`)
      }
    }
    return () => channel.close()
  }, [])

  const open = (id) => {
    setSelected(id)
    setView('notes')
  }
  const go = (next) => {
    setView(next)
    setSelected(null)
  }
  const spaces = mine ? workspaceNames(mine) : []
  const openSpace = spaces.includes(space) ? space : ''
  const showMine = (name = '') => {
    setBackup(null)
    setSpace(name)
    localStorage.setItem('workspace', name)
    go('home')
  }
  const pick = (value) => {
    if (value === MANAGE) setManaging(true)
    else if (value === ALL) showMine()
    else if (value.startsWith('space:')) showMine(value.slice(6))
    else openLocal(value)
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
    setEditing({ template, key: `new:${crypto.randomUUID()}`, space: openSpace })
  }

  const patch = (id, change) => commit({ notes: book.current.notes.map((n, i) => (i === id ? { ...n, ...change } : n)) })

  const actions = {
    edit: (id, at) => setEditing({ id, at }),
    enhance: async (id) => (await needKey()) && setEditing({ id, enhance: true }),
    patch,
    trash: async (id, deleted) => {
      await patch(id, { isDeleted: deleted ? 1 : 0 })
      setSelected(null)
      say(deleted ? 'Moved to Trash' : 'Restored', () => patch(id, { isDeleted: deleted ? 0 : 1 }))
    },
    move: async (id, workspace) => {
      await patch(id, { workspace })
      say(workspace ? `Moved to ${workspace}` : 'Removed from its workspace')
    },
    duplicate: async (id) => {
      const source = book.current.notes[id]
      const notes = [...book.current.notes, { ...source, title: `${source.title} (copy)`, timeStamp: formatTime(new Date()), pinned: false }]
      if (await commit({ notes })) setSelected(notes.length - 1)
    },
  }

  const resume = (key) => {
    setListing(false)
    setBackup(null)
    if (key.startsWith('new:')) setEditing({ key, space: drafts[key].space })
    else {
      const id = Number(key.slice('note:'.length))
      open(id)
      setEditing({ id })
    }
  }

  const draftKey = editing && (editing.key ?? `note:${editing.id}`)

  const save = async (fields) => {
    const { id } = editing
    const old = book.current.notes[id]
    const entry = { ...(old ?? (editing.space && { workspace: editing.space })), ...fields, timeStamp: formatTime(new Date()), isDeleted: 0 }
    const notes = old ? book.current.notes.map((n, i) => (i === id ? entry : n)) : [...book.current.notes, entry]
    if (await commit({ notes })) {
      open(old ? id : notes.length - 1)
      saveDraft(draftKey, null)
      setEditing(null)
    }
  }

  // Writes everything, or one workspace's notes, to a new file.
  const writeBackup = async (workspace = '') => {
    setChoosing(false)
    const saved = book.current
    const name = backupName(new Date(), workspace)
    const content = workspace
      ? toFile(saved.notes.filter((n) => n.workspace === workspace), [], [workspace])
      : toFile(saved.notes, saved.tasks, workspaceNames(saved))
    const res = await fetch(`/__backups/${encodeURIComponent(name)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: content })
    if (!res.ok) return say('Could not write the backup file. Wait a second and try again.')
    if (!workspace && book.current === saved) await commit({}, false)
    await refreshFiles()
    say(`Saved ${name}`)
  }

  const backUp = () => {
    if (!book.current) return
    if (workspaceNames(book.current).length) setChoosing(true)
    else writeBackup()
  }

  const importBackup = async () => {
    const merged = mergeBook(book.current, backup)
    const added = merged.notes.length - book.current.notes.length
    const tasks = merged.tasks.length - book.current.tasks.length
    const folders = workspaceNames(merged).length - workspaceNames(book.current).length
    if ((added || tasks || folders) && !(await commit(merged))) return
    showMine()
    say(added || tasks ? `Added ${added} notes and ${tasks} tasks` : 'My notes already has all of these')
  }

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || editing) return
      const key = e.key.toLowerCase()
      const run = key === '/' ? () => setHelp((h) => !h) : key === 'k' ? () => setPalette((p) => !p) : key === 'n' ? () => newNote() : key === 'b' ? backUp : NAV[Number(key) - 1] ? () => go(NAV[Number(key) - 1][0]) : null
      if (!run) return
      e.preventDefault()
      run()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const current = backup ?? mine
  const notes = useMemo(() => {
    const all = views(current?.notes ?? [])
    return !backup && openSpace ? all.filter((n) => n.workspace === openSpace) : all
  }, [current?.notes, backup, openSpace])
  // Drafts of saved notes that still match their note, and all drafts of new notes.
  const entries = mine
    ? Object.entries(drafts)
        .filter(([key]) => key.startsWith('new:') || draftFor(drafts, Number(key.slice(5)), mine.notes[Number(key.slice(5))]))
        .map(([key, draft]) => ({ key, draft }))
        .sort((a, b) => b.draft.updated - a.draft.updated)
    : []
  const draftIds = new Set(entries.filter((e) => e.key.startsWith('note:')).map((e) => Number(e.key.slice(5))))
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')

  const commands = palette
    ? [
        { key: 'new', label: 'New note', kind: '⌘N', run: () => newNote() },
        { key: 'journal', label: 'New journal entry', kind: 'action', run: () => newNote('Journal') },
        { key: 'backup', label: 'Back up My notes', kind: '⌘B', run: backUp },
        { key: 'spaces', label: 'Manage workspaces', kind: 'action', run: () => setManaging(true) },
        ...['', ...spaces].map((w) => ({ key: `space:${w}`, label: w ? `Open workspace ${w}` : 'Show all notes', kind: 'workspace', run: () => showMine(w) })),
        { key: 'help', label: 'How to use Scriptor', kind: 'help', run: () => setHelp(true) },
        { key: 'settings', label: 'Settings', kind: 'action', run: () => setAsking('settings') },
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
        <button className="end" onClick={() => setAsking('settings')} title="Settings">
          <Icon name="settings" />
          <span>Settings</span>
        </button>
        <button onClick={() => setHelp(true)} title="Help">
          <Icon name="help" />
          <span>Help</span>
        </button>
        <button onClick={toggleTheme} title="Light / dark">
          <Icon name="moon" />
          <span>Theme</span>
        </button>
      </nav>

      <div className="main">
        <header>
          <h1 className="wordmark">Scriptor</h1>
          <select
            aria-label="Workspace or backup"
            value={!backup ? (openSpace ? `space:${openSpace}` : ALL) : files.includes(backup.name) ? backup.name : 'other'}
            onChange={(e) => pick(e.target.value)}
          >
            <optgroup label="Workspaces">
              <option value={ALL}>All notes</option>
              {spaces.map((w) => <option key={w} value={`space:${w}`}>{w}</option>)}
              <option value={MANAGE}>＋ New or manage…</option>
            </optgroup>
            {backup && !files.includes(backup.name) && <option value="other">{backup.name}</option>}
            <optgroup label="Backup files (read only)">
              {files.map((f) => <option key={f}>{f}</option>)}
            </optgroup>
          </select>
          <span className="grow" />
          {update && <button onClick={() => setUpdating(true)}>Update to {update.version}</button>}
          {entries.length > 0 && <button onClick={() => setListing(true)}>Drafts · {entries.length}</button>}
          <button onClick={() => setHelp(true)} aria-label="Help for this screen" title="Help for this screen">?</button>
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
            <NotesView key={backup?.name ?? `${MINE}/${openSpace}`} notes={notes} spaces={spaces} readOnly={!!backup} selected={selected} onSelect={setSelected} actions={actions} searchRef={searchRef} claude={claude} drafts={backup ? undefined : draftIds} />
          ) : shown === 'calendar' ? (
            <Calendar key={backup?.name ?? `${MINE}/${openSpace}`} notes={notes} onOpen={open} />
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
      {editing && (
        <Editor
          key={draftKey}
          note={editing.id === undefined ? null : views(mine.notes)[editing.id]}
          template={editing.template}
          at={editing.at}
          enhance={editing.enhance}
          claude={claude}
          knownTags={[...new Set(views(mine.notes).flatMap((n) => n.tags))]}
          needKey={needKey}
          draft={editing.id === undefined ? drafts[draftKey] : draftFor(drafts, editing.id, mine.notes[editing.id])}
          onDraft={(draft) => saveDraft(draftKey, draft && { ...draft, space: editing.space })}
          onSave={save}
          onCancel={() => {
            setEditing(null)
            if (draftsRef.current[draftKey]) say('Kept as a draft')
          }}
        />
      )}
      {listing && <Drafts entries={entries} onOpen={resume} onDiscard={(key) => saveDraft(key, null)} onClose={() => setListing(false)} />}
      {managing && mine && (
        <Workspaces
          names={spaces}
          counts={views(mine.notes).reduce((c, n) => (n.deleted ? c : { ...c, [n.workspace]: (c[n.workspace] ?? 0) + 1 }), {})}
          onCreate={async (name) => {
            await commit({ workspaces: [...spaces, name] })
            setManaging(false)
            showMine(name)
          }}
          onRename={async (from, to) => {
            await commit(renameWorkspace(book.current, from, to))
            if (space === from) showMine(to)
          }}
          onRemove={async (name) => {
            await commit(renameWorkspace(book.current, name, ''))
            if (space === name) showMine()
          }}
          onClose={() => setManaging(false)}
        />
      )}
      {choosing && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setChoosing(false)} onKeyDown={(e) => e.key === 'Escape' && setChoosing(false)}>
          <div className="sheet spaces" role="dialog" aria-label="Back up">
            <h2>What should be backed up?</h2>
            <button autoFocus className="primary" onClick={() => writeBackup()}>
              Everything: all notes and tasks
            </button>
            {spaces.map((w) => (
              <button key={w} onClick={() => writeBackup(w)}>
                Only the “{w}” workspace
              </button>
            ))}
            <button className="ghost" onClick={() => setChoosing(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {asking === 'key' && <NeedKey onSettings={() => setAsking('settings')} onClose={() => setAsking(null)} />}
      {asking === 'settings' && <Settings onClose={() => setAsking(null)} onUpdate={(status) => (setAsking(null), offer(status))} />}
      {updating && update && <Update version={update.version} canInstall={update.canInstall} onClose={() => setUpdating(false)} />}
      {voiceOffer && <VoiceFiles onClose={() => setVoiceOffer(false)} />}
      {help && <Help topic={editing ? 'write' : shown} onClose={() => setHelp(false)} />}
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
