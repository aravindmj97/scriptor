import { app, BrowserWindow, dialog, net, protocol, session, shell } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { listBackups, saveBackup } from './backups.js'
import { speakPhrase } from './speak.js'
import { claudeRoute } from '../dist/engine/claude.mjs'
import { updateRoute } from './update.js'
import { modelsDir, ready as voiceReady, voiceFilesRoute } from './voicefiles.js'
import { readSettings, startBackground, stopBackground } from './background.js'

// No server or port: the app reads its own files through a private app:// scheme.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

const root = app.getAppPath()
const dist = path.join(root, 'dist')
// backupDir is the project folder, recorded when the app is built. An installed copy on a
// computer without that folder keeps its backups in Documents/Scriptor.
const built = JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).backupDir
// The choice is remembered, so an update from a downloaded release keeps using the same folder.
const remembered = path.join(app.getPath('userData'), 'backup-folder.txt')
if (built && fs.existsSync(built)) {
  fs.mkdirSync(path.dirname(remembered), { recursive: true })
  fs.writeFileSync(remembered, built)
}
const saved = fs.existsSync(remembered) ? fs.readFileSync(remembered, 'utf8').trim() : ''
const backupDir = saved && fs.existsSync(saved) ? saved : app.isPackaged ? path.join(app.getPath('documents'), 'Scriptor') : root
// Only this app's own files may load or be contacted; the voice models need WebAssembly.
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob: data:"
// Serves a file from inside one folder, with the headers that let the models use several cores.
async function serve(folder, relative) {
  const file = path.join(folder, relative)
  if (!file.startsWith(folder + path.sep) || !fs.existsSync(file)) return new Response(null, { status: 404 })
  const res = await net.fetch(pathToFileURL(file).toString())
  const headers = new Headers(res.headers)
  headers.set('Content-Security-Policy', CSP)
  headers.set('Cross-Origin-Opener-Policy', 'same-origin')
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
  return new Response(res.body, { status: res.status, headers })
}

// Prints a note's page to a PDF, in a hidden window that cannot run scripts.
async function exportPdf(name, html) {
  const folder = await fs.promises.mkdtemp(path.join(app.getPath('temp'), 'scriptor-'))
  const page = path.join(folder, 'note.html')
  const win = new BrowserWindow({ show: false, webPreferences: { javascript: false, partition: 'export' } })
  try {
    await fs.promises.writeFile(page, html, { mode: 0o600 })
    await win.loadFile(page)
    const pdf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' })
    const { filePath } = await dialog.showSaveDialog({ defaultPath: path.join(app.getPath('documents'), path.basename(name)), filters: [{ name: 'PDF', extensions: ['pdf'] }] })
    if (filePath) await fs.promises.writeFile(filePath, pdf)
    return !!filePath
  } finally {
    win.destroy()
    await fs.promises.rm(folder, { recursive: true, force: true })
  }
}

async function handle(request) {
  const pathname = decodeURIComponent(new URL(request.url).pathname)
  if (pathname.startsWith('/__pdf/') && request.method === 'PUT') return Response.json({ saved: await exportPdf(pathname.slice('/__pdf/'.length), await request.text()) })
  if (pathname === '/__models') return voiceFilesRoute(request)
  if (pathname === '/__speak' && request.method === 'PUT') return voiceReady() ? speakPhrase(request, root, modelsDir) : new Response('Download the voice files first', { status: 503 })
  if (pathname === '/__claude') return claudeRoute(request)
  if (pathname === '/__update') return updateRoute(request)
  if (pathname === '/__backups') return Response.json(listBackups(backupDir))
  if (pathname.startsWith('/__backups/')) {
    const name = pathname.slice('/__backups/'.length)
    if (request.method === 'PUT') {
      try {
        saveBackup(backupDir, name, await request.text())
        return new Response(null, { status: 201 })
      } catch {
        return new Response(null, { status: 400 })
      }
    }
    if (!listBackups(backupDir).includes(name)) return new Response(null, { status: 404 })
    return new Response(await fs.promises.readFile(path.join(backupDir, name)))
  }
  if (pathname.startsWith('/models/')) return serve(modelsDir, pathname.slice('/models/'.length))
  return serve(dist, pathname === '/' ? 'index.html' : pathname)
}

let mainWindow
let quickWindow
let quitting = false
let settings

const hidden = (win) => win.webContents.executeJavaScript("dispatchEvent(new Event('scriptor-hide'))").catch(() => {})

// Links open in the default browser; a window itself never leaves the app.
function guard(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto):/i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
}

// Closing hides a window instead of destroying it, so the app stays ready.
function hideOnClose(win, keep) {
  win.on('close', (e) => {
    if (quitting || !keep()) return
    e.preventDefault()
    hidden(win)
    win.hide()
  })
}

function show() {
  if (!mainWindow || mainWindow.isDestroyed()) createWindow()
  mainWindow.show()
  mainWindow.focus()
}

function quickNote() {
  if (!quickWindow || quickWindow.isDestroyed()) {
    quickWindow = new BrowserWindow({
      width: 480,
      height: 420,
      show: false,
      alwaysOnTop: true,
      fullscreenable: false,
      maximizable: false,
      ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' } : { autoHideMenuBar: true }),
      backgroundColor: '#eeede6',
    })
    guard(quickWindow)
    quickWindow.once('ready-to-show', () => quickWindow.show())
    quickWindow.loadURL('app://scriptor/?quick')
  } else quickWindow.show()
  app.focus({ steal: true })
  quickWindow.focus()
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 760,
    minHeight: 480,
    // Mac gets the inset title bar; other systems keep their usual window frame.
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 18 } } : { autoHideMenuBar: true }),
    backgroundColor: '#eeede6',
  })
  mainWindow = win
  guard(win)
  hideOnClose(win, () => settings.background)
  // With background mode off, closing the window quits the app.
  win.on('closed', () => !quitting && app.quit())
  win.loadURL('app://scriptor/')
}

// A second launch just brings back the running app.
if (!app.requestSingleInstanceLock()) app.exit()

app.whenReady().then(() => {
  fs.mkdirSync(backupDir, { recursive: true })
  protocol.handle('app', handle)
  // The microphone (for dictation) and copying are the only permissions granted.
  const allowed = (permission, details) =>
    permission === 'clipboard-sanitized-write' || (permission === 'media' && !(details.mediaTypes ?? [details.mediaType]).includes('video'))
  session.defaultSession.setPermissionRequestHandler((contents, permission, done, details) => done(contents.getURL().startsWith('app://') && allowed(permission, details)))
  session.defaultSession.setPermissionCheckHandler((_contents, permission, origin, details) => origin.startsWith('app://') && allowed(permission, details))
  settings = readSettings()
  createWindow()
  startBackground(settings, { show, quickNote })
})

app.on('before-quit', () => (quitting = true))
app.on('activate', () => app.isReady() && show())
app.on('second-instance', show)
app.on('will-quit', stopBackground)
app.on('window-all-closed', () => app.quit())
