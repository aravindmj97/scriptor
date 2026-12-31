// Recognises the modifier-only shortcuts. It looks at which keys go down and up and keeps
// nothing: Control+Option pressed alone on Mac, or Ctrl tapped twice elsewhere.
const CTRL = new Set([29, 3613])
const ALT = new Set([56, 3640])

export function chordDetector(platform, fire, now = Date.now) {
  const down = new Set()
  let spoiled = false // another key or a click joined in
  let armed = false
  let pressedAt = 0
  let lastTap = 0
  let lastEvent = 0

  const seen = () => {
    const time = now()
    if (time - lastEvent > 5000) (down.clear(), (spoiled = armed = false)) // a key release was missed
    lastEvent = time
    return time
  }

  return {
    keydown(code) {
      const time = seen()
      if (down.has(code)) return // held keys repeat
      if (!down.size) pressedAt = time
      down.add(code)
      if (!CTRL.has(code) && !(platform === 'darwin' && ALT.has(code))) {
        spoiled = true
        lastTap = 0
      } else if (platform === 'darwin' && [...down].some((k) => CTRL.has(k)) && [...down].some((k) => ALT.has(k))) armed = true
    },
    keyup(code) {
      const time = seen()
      if (!down.delete(code) || down.size) return
      if (!spoiled && platform === 'darwin' && armed && time - pressedAt < 1500) fire()
      if (!spoiled && platform !== 'darwin' && CTRL.has(code) && time - pressedAt < 300) {
        if (lastTap && time - lastTap < 450) {
          lastTap = 0
          fire()
        } else lastTap = time
      } else lastTap = 0
      spoiled = armed = false
    },
    click() {
      spoiled = true
      lastTap = 0
    },
  }
}
