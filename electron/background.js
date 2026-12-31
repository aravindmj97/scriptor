// Keeps Scriptor available after its window is closed: menu bar icon and global shortcuts.
import { app, globalShortcut, Menu, nativeImage, shell, systemPreferences, Tray } from 'electron'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { chordDetector } from './chord.js'

const mac = process.platform === 'darwin'
export const SHORTCUT = mac ? 'Control+Option+N' : 'Ctrl+Alt+N'
const CHORD = mac ? 'Control + Option' : 'double-tap Ctrl'

const file = () => path.join(app.getPath('userData'), 'settings.json')

export function readSettings() {
  try {
    return { background: true, ...JSON.parse(fs.readFileSync(file())) }
  } catch {
    return { background: true }
  }
}

let tray // kept so it is not garbage collected
let hook

// macOS only lets an allowed app see keys pressed in other apps.
const allowed = (ask) => !mac || systemPreferences.isTrustedAccessibilityClient(ask)

// Privacy & Security → Accessibility, not the Accessibility page in the sidebar.
const openSettings = () => shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility')

function listen(quickNote) {
  if (hook || !allowed(false)) return !!hook
  try {
    const { uIOhook } = createRequire(import.meta.url)('uiohook-napi')
    const keys = chordDetector(process.platform, quickNote)
    uIOhook.on('keydown', (e) => keys.keydown(e.keycode))
    uIOhook.on('keyup', (e) => keys.keyup(e.keycode))
    uIOhook.on('mousedown', () => keys.click())
    uIOhook.start()
    hook = uIOhook
  } catch (e) {
    console.error('Modifier shortcut unavailable:', e.message)
  }
  return !!hook
}

export const stopBackground = () => (globalShortcut.unregisterAll(), hook?.stop())

export function startBackground(settings, { show, quickNote }) {
  const registered = globalShortcut.register(SHORTCUT, quickNote)
  const icon = nativeImage.createFromPath(path.join(app.getAppPath(), 'build', 'icon.png')).resize({ width: 20, height: 20 })
  tray = new Tray(icon)
  tray.setToolTip('Scriptor')

  const menu = () => {
    const listening = listen(quickNote)
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Scriptor', click: show },
        { label: registered ? 'Quick note' : 'Quick note (shortcut is used by another app)', accelerator: SHORTCUT, click: quickNote },
        listening
          ? { label: `Also opens with ${CHORD}`, enabled: false }
          : {
              label: `Turn on ${CHORD}…`,
              click: () => {
                if (allowed(true)) return menu() // asking also adds Scriptor to the list
                openSettings()
                const wait = setInterval(() => allowed(false) && (clearInterval(wait), menu()), 2000)
                setTimeout(() => clearInterval(wait), 120000)
              },
            },
        ...(mac ? [{ label: 'Accessibility Settings…', click: openSettings }] : []),
        { type: 'separator' },
        {
          label: 'Keep running when the window is closed',
          type: 'checkbox',
          checked: settings.background,
          click: (item) => {
            settings.background = item.checked
            fs.writeFileSync(file(), JSON.stringify(settings))
          },
        },
        { label: 'Quit Scriptor', click: () => app.quit() },
      ]),
    )
  }
  menu()
}
