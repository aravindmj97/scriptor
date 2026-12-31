import { useState } from 'react'
import { Forest, Icon } from './icons.jsx'
import { dayKey, isHidden, stats, words } from './model.js'
import { day } from './format.js'
import { TEMPLATES } from './Editor.jsx'

const greeting = (h) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')

const Row = ({ note, onOpen }) => (
  <button className="item" onClick={() => onOpen(note.id)}>
    <span className="badge"><Icon name={note.pinned ? 'pin' : 'notes'} /></span>
    <span className="grow">
      <strong>{note.title}</strong>
      <small>{day(note)} · {isHidden(note) ? 'hidden' : `${words(note)} words`}</small>
    </span>
    <Icon name="next" />
  </button>
)

export function Tasks({ tasks, onChange, compact }) {
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const add = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    onChange([...tasks, { id: crypto.randomUUID(), text: text.trim(), due, done: false }])
    setText('')
    setDue('')
  }
  const sorted = [...tasks].sort((a, b) => a.done - b.done || (a.due || '9999').localeCompare(b.due || '9999'))
  return (
    <div className="tasks">
      <form className="row" onSubmit={add}>
        <input className="grow" aria-label="New task" placeholder="Add a task…" value={text} onChange={(e) => setText(e.target.value)} />
        <input type="date" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="primary" aria-label="Add task"><Icon name="plus" /></button>
      </form>
      {(compact ? sorted.slice(0, 5) : sorted).map((t) => (
        <div key={t.id} className={t.done ? 'task done' : 'task'}>
          <input type="checkbox" aria-label={`Done: ${t.text}`} checked={!!t.done} onChange={() => onChange(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} />
          <span className="grow">
            {t.text}
            {t.due && <small>Due {new Date(`${t.due}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small>}
          </span>
          <button className="ghost" aria-label={`Delete task: ${t.text}`} onClick={() => onChange(tasks.filter((x) => x.id !== t.id))}>×</button>
        </div>
      ))}
      {!tasks.length && <p className="hint">Nothing to do. Enjoy the quiet.</p>}
    </div>
  )
}

export function Home({ notes, tasks, dirty, onTasks, onOpen, onNew, onBackUp, go }) {
  const [name, setName] = useState(() => localStorage.getItem('name') ?? '')
  const live = notes.filter((n) => !n.deleted)
  const recent = [...live].sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
  const pinned = live.filter((n) => n.pinned)
  const done = tasks.filter((t) => t.done).length
  const now = new Date()
  const memories = live.filter((n) => n.date && n.date.getMonth() === now.getMonth() && n.date.getFullYear() < now.getFullYear()).slice(0, 3)

  return (
    <div className="page home">
      <p className="script">Small notes,<br />big ideas ↗</p>
      <h2 className="hello">
        {greeting(now.getHours())},
        <input aria-label="Your name" placeholder="your name" value={name} onChange={(e) => (setName(e.target.value), localStorage.setItem('name', e.target.value))} />
      </h2>
      <p className="hint">Write what matters. One note at a time.</p>

      <div className="hero">
        <Forest />
        <div className="hero-text">
          <small>Your notebook</small>
          <b>{live.length}</b>
          <small>notes · {stats(notes).words.toLocaleString()} words</small>
          <div className="progress"><i style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} /></div>
          <small>{tasks.length ? `${done} of ${tasks.length} tasks done` : 'No tasks yet'}</small>
        </div>
        <button onClick={onBackUp}>{dirty ? 'Back up changes' : 'Back up'} →</button>
      </div>

      <h3>Start something</h3>
      <div className="chips">
        {Object.keys(TEMPLATES).map((t) => (
          <button key={t} className="chip" onClick={() => onNew(t)}>+ {t}</button>
        ))}
      </div>

      <div className="columns">
        <section>
          <div className="row between"><h3>{pinned.length ? 'Pinned' : 'Recent notes'}</h3><button className="ghost" onClick={() => go('notes')}>See all →</button></div>
          {(pinned.length ? pinned : recent).slice(0, 5).map((n) => <Row key={n.id} note={n} onOpen={onOpen} />)}
          {memories.length > 0 && (
            <>
              <h3>From this month, years ago</h3>
              {memories.map((n) => <Row key={n.id} note={n} onOpen={onOpen} />)}
            </>
          )}
        </section>
        <section>
          <div className="row between"><h3>Tasks</h3><button className="ghost" onClick={() => go('tasks')}>See all →</button></div>
          <Tasks tasks={tasks} onChange={onTasks} compact />
          <p className="script">Better than yesterday</p>
        </section>
      </div>
    </div>
  )
}

export function Calendar({ notes, onOpen }) {
  const live = notes.filter((n) => !n.deleted && n.date)
  const latest = live.reduce((a, n) => (n.date > a ? n.date : a), new Date(0))
  const [picked, setPicked] = useState(() => (latest.getTime() ? latest : new Date()))
  const year = picked.getFullYear()
  const month = picked.getMonth()
  const marked = new Set(live.map((n) => dayKey(n.date)))
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const length = new Date(year, month + 1, 0).getDate()
  const onDay = live.filter((n) => dayKey(n.date) === dayKey(picked)).sort((a, b) => a.date - b.date)
  const inMonth = live.filter((n) => n.date.getFullYear() === year && n.date.getMonth() === month).sort((a, b) => a.date - b.date)

  return (
    <div className="page">
      <div className="row between">
        <h2>{picked.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
        <div className="row">
          <button aria-label="Previous month" onClick={() => setPicked(new Date(year, month - 1, 1))}><Icon name="back" /></button>
          <button onClick={() => setPicked(new Date())}>Today</button>
          <button aria-label="Next month" onClick={() => setPicked(new Date(year, month + 1, 1))}><Icon name="next" /></button>
        </div>
      </div>
      <div className="grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <small key={d}>{d}</small>)}
        {Array.from({ length: offset }, (_, i) => <span key={`gap${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const date = new Date(year, month, i + 1)
          const key = dayKey(date)
          return (
            <button key={key} className={`${key === dayKey(picked) ? 'on' : ''} ${marked.has(key) ? 'marked' : ''}`} onClick={() => setPicked(date)}>
              {i + 1}
            </button>
          )
        })}
      </div>
      <h3>{onDay.length ? 'On this day' : 'This month'}</h3>
      <div className="timeline">
        {(onDay.length ? onDay : inMonth).map((n) => (
          <div key={n.id} className="slot">
            <small>{n.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small>
            <Row note={n} onOpen={onOpen} />
          </div>
        ))}
        {!inMonth.length && <p className="hint">No notes this month.</p>}
      </div>
    </div>
  )
}

export function Insights({ notes, onOpen }) {
  const s = stats(notes)
  const max = Math.max(1, ...s.years.map(([, v]) => v))
  return (
    <div className="page">
      <h2>Insights</h2>
      <div className="tiles">
        {[['Notes', s.count], ['Words', s.words], ['Pinned', s.pinned], ['Tags', s.tags.length]].map(([label, value]) => (
          <div key={label} className="tile"><b>{value.toLocaleString()}</b><small>{label}</small></div>
        ))}
      </div>
      <h3>Notes by year last edited</h3>
      <div className="bars">
        {s.years.map(([year, count]) => (
          <div key={year}>
            <small>{count}</small>
            <i style={{ height: `${(count / max) * 120}px` }} />
            <small>{year}</small>
          </div>
        ))}
      </div>
      {s.tags.length > 0 && <div className="chips">{s.tags.map(([t, c]) => <span key={t} className="chip">#{t} · {c}</span>)}</div>}
      <h3>Longest notes</h3>
      {s.longest.map((n) => <Row key={n.id} note={n} onOpen={onOpen} />)}
    </div>
  )
}
