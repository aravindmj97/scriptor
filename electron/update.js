// New versions come from this project's GitHub releases. Nothing is installed until the
// person presses "Update now", and a download must match the checksum GitHub publishes.
import { app, shell } from 'electron'
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { isNewer, pickAsset } from './versions.js'

const REPO = 'aravindmj97/scriptor'
const FEED = `https://api.github.com/repos/${REPO}/releases/latest`
const PAGE = `https://github.com/${REPO}/releases/latest`
const run = promisify(execFile)

const file = () => path.join(app.getPath('userData'), 'update.json')
const checksOn = () => {
  try {
    return JSON.parse(fs.readFileSync(file())).check !== false
  } catch {
    return true
  }
}

let found = null // { version, asset }
let progress = { state: 'idle', percent: 0 }

// The folder of the running Mac app, if it is somewhere it can be replaced.
function macBundle() {
  const bundle = path.resolve(app.getPath('exe'), '../../..')
  if (!bundle.endsWith('.app') || /\/AppTranslocation\/|^\/Volumes\//.test(bundle)) return null
  try {
    fs.accessSync(path.dirname(bundle), fs.constants.W_OK)
    return bundle
  } catch {
    return null
  }
}

// Whether this copy can replace itself; otherwise "Update now" opens the download page.
const canInstall = () =>
  app.isPackaged && (process.platform === 'darwin' ? !!macBundle() : process.platform === 'win32' || !!process.env.APPIMAGE)

async function check(force) {
  if (!app.isPackaged || (!force && !checksOn())) return null
  const res = await fetch(FEED, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Scriptor' } })
  if (!res.ok) throw new Error('Could not check for a new version. Try again later.')
  const release = await res.json()
  const version = String(release.tag_name).replace(/^v/, '')
  if (!isNewer(version, app.getVersion())) return (found = null)
  const asset = pickAsset(release.assets, process.platform, process.arch)
  found = { version, asset }
  return found
}

async function download({ asset }, target) {
  const res = await fetch(asset.browser_download_url, { headers: { 'User-Agent': 'Scriptor' } })
  if (!res.ok) throw new Error('The download failed. Check your connection and try again.')
  const hash = createHash('sha256')
  const out = await fs.promises.open(target, 'w', 0o755)
  let done = 0
  try {
    for await (const chunk of res.body) {
      hash.update(chunk)
      await out.write(chunk)
      done += chunk.length
      progress = { state: 'downloading', percent: Math.floor((done / asset.size) * 100) }
    }
  } finally {
    await out.close()
  }
  if (`sha256:${hash.digest('hex')}` !== asset.digest) throw new Error('The download was damaged, so it was not installed.')
}

// Waits for this app to close, puts the new one in its place and opens it. If the new one
// cannot be moved in, the old one is put back.
const SWAP = `
while kill -0 "$1" 2>/dev/null; do sleep 0.3; done
mv "$2" "$2.old" || exit 1
if mv "$3" "$2"; then rm -rf "$2.old"; else mv "$2.old" "$2"; fi
open "$2"
`

async function installMac(dmg, folder) {
  const bundle = macBundle()
  const mount = path.join(folder, 'disk')
  const staged = path.join(path.dirname(bundle), '.Scriptor-update.app')
  await run('hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', mount, dmg])
  try {
    await fs.promises.rm(staged, { recursive: true, force: true })
    await run('ditto', [path.join(mount, 'Scriptor.app'), staged])
    await run('codesign', ['--verify', '--deep', staged])
  } finally {
    await run('hdiutil', ['detach', mount]).catch(() => {})
  }
  spawn('/bin/sh', ['-c', SWAP, 'sh', String(process.pid), bundle, staged], { detached: true, stdio: 'ignore' }).unref()
}

async function install() {
  if (!found) throw new Error('There is no new version to install.')
  if (!canInstall() || !found.asset?.digest) {
    await shell.openExternal(PAGE)
    return { opened: true }
  }
  const folder = await fs.promises.mkdtemp(path.join(app.getPath('temp'), 'scriptor-update-'))
  const appImage = process.env.APPIMAGE
  // The AppImage is downloaded beside the old one so it can be renamed over it.
  const target = process.platform === 'linux' ? `${appImage}.new` : path.join(folder, found.asset.name)
  progress = { state: 'downloading', percent: 0 }
  await download(found, target)
  progress = { state: 'installing', percent: 100 }
  if (process.platform === 'darwin') await installMac(target, folder)
  else if (process.platform === 'win32') spawn(target, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref()
  else {
    await fs.promises.rename(target, appImage)
    app.relaunch({ execPath: appImage, args: [] })
  }
  setTimeout(() => app.quit(), 300)
  return { restarting: true }
}

const answer = () => ({
  current: app.getVersion(),
  check: checksOn(),
  packaged: app.isPackaged,
  version: found?.version ?? null,
  canInstall: canInstall(),
  ...progress,
})

export async function updateRoute(request) {
  try {
    if (request.method === 'PUT') fs.writeFileSync(file(), JSON.stringify({ check: (await request.json()).check !== false }))
    if (request.method === 'POST') {
      if (progress.state !== 'idle') return Response.json(answer())
      progress = { state: 'downloading', percent: 0 }
      try {
        return Response.json({ ...answer(), ...(await install()) })
      } finally {
        if (process.platform !== 'darwin' || progress.state !== 'installing') progress = { state: 'idle', percent: 0 }
      }
    }
    const look = new URL(request.url).searchParams.get('check') // "auto" on launch, "now" from Settings
    if (look) await check(look === 'now')
    return Response.json(answer())
  } catch (error) {
    progress = { state: 'idle', percent: 0 }
    return Response.json({ ...answer(), error: error.message }, { status: 502 })
  }
}
