// "My notes": the editable notebook, stored in IndexedDB on this computer.
// Notes are kept in the backup file's own shape, so a backup is a straight dump.
const open = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open('scriptor', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('state')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

async function run(mode, action) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', mode)
    const req = action(tx.objectStore('state'))
    tx.oncomplete = () => (db.close(), resolve(req.result))
    tx.onerror = tx.onabort = () => (db.close(), reject(tx.error))
  })
}

export const readNotebook = () => run('readonly', (s) => s.get('notebook'))
export const writeNotebook = (value) => run('readwrite', (s) => s.put(value, 'notebook'))
// Unfinished edits, kept apart from the notes and never put in backups.
export const readDrafts = () => run('readonly', (s) => s.get('drafts'))
export const writeDrafts = (value) => run('readwrite', (s) => s.put(value, 'drafts'))
export const readFonts = () => run('readonly', (s) => s.get('fonts'))
export const writeFonts = (value) => run('readwrite', (s) => s.put(value, 'fonts'))
