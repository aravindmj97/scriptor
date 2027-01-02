// The voice models are not inside the installer. They are downloaded from this project's
// GitHub, only if the person wants the voice features, and each file must match the
// checksum recorded here.
import { app } from 'electron'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import manifest from './models.json' with { type: 'json' }

const BASE = `https://github.com/aravindmj97/scriptor/releases/download/${manifest.release}/`

// In development the project's own copy is used, if get-models.sh has fetched it.
const local = path.join(app.getAppPath(), 'models')
export const modelsDir = !app.isPackaged && fs.existsSync(local) ? local : path.join(app.getPath('userData'), 'models')

const file = (f) => path.join(modelsDir, f.path)
const has = (f) => fs.existsSync(file(f)) && fs.statSync(file(f)).size === f.size
const total = manifest.files.reduce((sum, f) => sum + f.size, 0)

let state = 'idle' // idle | downloading | failed
let error = ''
let done = 0

export const ready = () => manifest.files.every(has)

const status = () => ({
  ready: ready(),
  state,
  error,
  percent: Math.floor((done / total) * 100),
  megabytes: Math.round(total / 1e6),
})

async function fetchFile(f) {
  const target = file(f)
  const part = `${target}.part`
  await fs.promises.mkdir(path.dirname(target), { recursive: true })
  const res = await fetch(BASE + f.name)
  if (!res.ok) throw new Error('The download failed. Check your connection and try again.')
  const hash = createHash('sha256')
  const out = await fs.promises.open(part, 'w')
  try {
    for await (const chunk of res.body) {
      hash.update(chunk)
      await out.write(chunk)
      done += chunk.length
    }
  } finally {
    await out.close()
  }
  if (hash.digest('hex') !== f.sha256) {
    await fs.promises.rm(part, { force: true })
    throw new Error('A downloaded file was damaged. Please try again.')
  }
  await fs.promises.rename(part, target)
}

// Files already here are kept, so a stopped download carries on from the last whole file.
async function download() {
  state = 'downloading'
  error = ''
  done = manifest.files.filter(has).reduce((sum, f) => sum + f.size, 0)
  try {
    for (const f of manifest.files) if (!has(f)) await fetchFile(f)
    state = 'idle'
  } catch (e) {
    state = 'failed'
    error = e.message === 'fetch failed' ? 'Could not reach GitHub. Check your internet connection.' : e.message
  }
}

export async function voiceFilesRoute(request) {
  if (request.method === 'POST' && state !== 'downloading' && !ready()) download()
  return Response.json(status())
}
