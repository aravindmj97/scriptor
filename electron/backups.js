import fs from 'node:fs'
import path from 'node:path'

export const isBackup = (name) => /^Scriptor_Backup.*\.(txt|json)$/i.test(name)

export function listBackups(dir) {
  try {
    return fs.readdirSync(dir).filter(isBackup).sort().reverse()
  } catch {
    return []
  }
}

// Always creates a new file: existing backups are never overwritten.
export function saveBackup(dir, name, content) {
  if (!isBackup(name) || path.basename(name) !== name) throw new Error('Bad backup name')
  if (!Array.isArray(JSON.parse(content).Notes)) throw new Error('Not a backup')
  fs.writeFileSync(path.join(dir, name), content, { flag: 'wx', mode: 0o600 })
}
