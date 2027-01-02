// Voice notes are stored on the note itself (`voice`), so backups carry them.
export const MAX_SECONDS = 300

const AUDIO = /^data:audio\/(webm|mp4|ogg)(;codecs=[\w.,-]+)?;base64,[A-Za-z0-9+/=]+$/

// Only embedded audio is accepted from a file: nothing that would fetch from elsewhere.
export const voicesOf = (raw) =>
  (Array.isArray(raw?.voice) ? raw.voice : [])
    .filter((v) => v && typeof v.id === 'string' && typeof v.data === 'string' && AUDIO.test(v.data))
    .map((v) => ({ id: v.id, data: v.data, seconds: Number(v.seconds) || 0, text: typeof v.text === 'string' ? v.text : '' }))

export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`

export const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
