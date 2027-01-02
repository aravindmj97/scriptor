export default function Drafts({ entries, onOpen, onDiscard, onClose }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="sheet settings" role="dialog" aria-label="Drafts">
        <h2>Drafts</h2>
        <p className="hint">Unfinished writing, kept on this computer until you save or discard it. Drafts are not part of backups.</p>
        {entries.map(({ key, draft }) => (
          <div className="row" key={key}>
            <button className="grow draft" onClick={() => onOpen(key)}>
              <strong>{draft.title.trim() || 'Untitled'}</strong>
              <small>{key.startsWith('new:') ? 'New note' : 'Changes to a saved note'} · {new Date(draft.updated).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small>
            </button>
            <button onClick={() => onDiscard(key)}>Discard</button>
          </div>
        ))}
        {!entries.length && <p className="hint">No drafts.</p>}
        <div className="row end">
          <button autoFocus onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
