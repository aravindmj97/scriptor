// Where this computer keeps backups: SCRIPTOR_NOTES, or a "Scriptor Notes" folder beside the project.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const project = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const dir = process.env.SCRIPTOR_NOTES || path.join(path.dirname(project), 'Scriptor Notes')
export const notesDir = fs.existsSync(dir) ? dir : null
