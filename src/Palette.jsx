import { useState } from 'react'

export default function Palette({ commands, onClose }) {
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const found = commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase())).slice(0, 9)
  const run = (c) => {
    onClose()
    c?.run()
  }
  return (
    <div className="overlay top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet palette" role="dialog" aria-label="Quick search">
        <input
          autoFocus
          aria-label="Search notes and actions"
          placeholder="Jump to a note or action…"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setAt(0))}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose()
            if (e.key === 'Enter') run(found[at])
            if (e.key === 'ArrowDown') (e.preventDefault(), setAt((i) => Math.min(found.length - 1, i + 1)))
            if (e.key === 'ArrowUp') (e.preventDefault(), setAt((i) => Math.max(0, i - 1)))
          }}
        />
        {found.map((c, i) => (
          <button key={c.key} className={i === at ? 'item active' : 'item'} onMouseEnter={() => setAt(i)} onClick={() => run(c)}>
            <span className="grow">{c.label}</span>
            <small>{c.kind}</small>
          </button>
        ))}
        {!found.length && <p className="hint">No matches.</p>}
      </div>
    </div>
  )
}
