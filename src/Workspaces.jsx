import { useState } from 'react'

// Create, rename and remove workspaces. Removing one never removes its notes.
export default function Workspaces({ names, counts, onCreate, onRename, onRemove, onClose }) {
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null) // { from, to }
  const [removing, setRemoving] = useState('')
  const taken = (value, except) => names.some((n) => n !== except && n.toLowerCase() === value.trim().toLowerCase())

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="sheet spaces" role="dialog" aria-label="Workspaces">
        <div className="row between">
          <h2>Workspaces</h2>
          <button onClick={onClose}>Close</button>
        </div>
        <p className="hint">Folders for your notes. New notes go into the workspace you have open.</p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim() && !taken(name)) onCreate(name.trim())
          }}
        >
          <input autoFocus className="grow" aria-label="New workspace name" placeholder="New workspace, e.g. College" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="primary" disabled={!name.trim() || taken(name)}>Create</button>
        </form>
        {names.map((space) =>
          editing?.from === space ? (
            <form
              key={space}
              className="row task"
              onSubmit={(e) => {
                e.preventDefault()
                const to = editing.to.trim()
                if (!to || taken(to, space)) return
                if (to !== space) onRename(space, to)
                setEditing(null)
              }}
            >
              <input autoFocus className="grow" aria-label={`New name for ${space}`} maxLength={40} value={editing.to} onChange={(e) => setEditing({ from: space, to: e.target.value })} />
              <button className="primary">Save</button>
            </form>
          ) : (
            <div key={space} className="task">
              <span className="grow">
                {space}
                <small>{counts[space] ?? 0} notes</small>
              </span>
              <button onClick={() => setEditing({ from: space, to: space })}>Rename</button>
              <button onClick={() => (removing === space ? onRemove(space) : setRemoving(space))}>{removing === space ? 'Confirm: keep notes, remove' : 'Remove'}</button>
            </div>
          ),
        )}
      </div>
    </div>
  )
}
