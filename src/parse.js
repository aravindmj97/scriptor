// Scriptor backup: { "Notes": [{ title, body (HTML), timeStamp, isDeleted }] }
// timeStamp looks like "10:12:PM 12-08-2018" (hh:mm:AM/PM dd-mm-yyyy).
export function parseTime(value) {
  const m = /^(\d{1,2}):(\d{2}):([ap]m)\s+(\d{1,2})-(\d{1,2})-(\d{4})$/i.exec(value?.trim() ?? '')
  if (!m) return null
  const [, h, min, half, day, month, year] = m
  const hour = (Number(h) % 12) + (half.toLowerCase() === 'pm' ? 12 : 0)
  return new Date(Number(year), month - 1, Number(day), hour, Number(min))
}

export function toText(html) {
  return decode(html.replace(/<br\s*\/?>|<\/(p|div|li)>/gi, ' ').replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}

function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[e])
}

const pad = (n) => String(n).padStart(2, '0')

export function formatTime(d) {
  const half = d.getHours() < 12 ? 'AM' : 'PM'
  return `${pad(d.getHours() % 12 || 12)}:${pad(d.getMinutes())}:${half} ${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`
}

// A backup of one workspace says so in its name.
export const backupName = (d, workspace = '') =>
  `Scriptor_Backup -${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}${workspace && ` (${workspace.replace(/[\\/:*?"<>|]/g, '-')})`}.txt`

export const isFullBackup = (name) => !/\)\.(txt|json)$/i.test(name)

const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// Plain text to the HTML the Scriptor app writes, and back.
export const toHtml = (text) => `<p dir="ltr">${text.split('\n').map(escape).join('<br>\n')}</p>\n`

export const toPlain = (html) =>
  decode(html.replace(/<br\s*\/?>\n?/gi, '\n').replace(/<[^>]*>/g, '')).replace(/\n$/, '')

// "Tasks" is this app's own addition and is written only when there are some.
export const toFile = (notes, tasks = [], workspaces = []) =>
  JSON.stringify({ Notes: notes.map(({ local, ...n }) => n), ...(tasks.length && { Tasks: tasks }), ...(workspaces.length && { Workspaces: workspaces }) })

export function parseWorkspaces(raw) {
  const { Workspaces } = JSON.parse(raw.replace(/^\uFEFF/, ''))
  return (Array.isArray(Workspaces) ? Workspaces : []).filter((w) => typeof w === 'string' && w)
}

export function parseTasks(raw) {
  const { Tasks } = JSON.parse(raw.replace(/^\uFEFF/, ''))
  return (Array.isArray(Tasks) ? Tasks : []).filter((t) => t && typeof t.text === 'string')
}

const keyOf = (n) => JSON.stringify([n.title, n.body, n.timeStamp, ...(Array.isArray(n.voice) ? n.voice.map((v) => v?.id) : [])])

// Adds the notes from a backup that the notebook does not already have.
export function mergeNotes(mine, theirs) {
  const have = new Set(mine.map(keyOf))
  return [...mine, ...theirs.filter((n) => !have.has(keyOf(n)))]
}

export function parseBackup(raw) {
  let data
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('This file is not valid JSON. It may be damaged or encrypted.')
  }
  if (!Array.isArray(data?.Notes)) throw new Error('No "Notes" list found. Is this a Scriptor backup?')
  return toViews(data.Notes)
}

export function toViews(notes) {
  return notes.map((n, id) => {
    const body = String(n?.body ?? '')
    return {
      id,
      raw: n,
      local: n?.local === true,
      title: String(n?.title ?? '').trim() || 'Untitled',
      body,
      text: toText(body),
      date: parseTime(n?.timeStamp),
      stamp: String(n?.timeStamp ?? ''),
      deleted: Number(n?.isDeleted) === 1,
    }
  })
}
