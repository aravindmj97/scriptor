// Pure helpers over notes and tasks.
import { mergeNotes, toPlain, toViews } from './parse.js'

const SENSITIVE = /pass|pwd|\bpin\b|otp|bank|card|account|secret|credential/i

// A note is masked if marked so, or if its title looks sensitive and it was never unmarked.
export const isHidden = (note) => note.raw.hidden ?? SENSITIVE.test(note.title)

export const views = (notes) =>
  toViews(notes).map((n) => ({ ...n, pinned: n.raw.pinned === true, tags: Array.isArray(n.raw.tags) ? n.raw.tags.map(String) : [] }))

export const parseTags = (value) => [...new Set(value.split(/[,#]/).map((t) => t.trim().toLowerCase()).filter(Boolean))]

export const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

export const words = (note) => (note.text ? note.text.split(' ').length : 0)

export function stats(notes) {
  const live = notes.filter((n) => !n.deleted)
  const years = {}
  const tags = {}
  for (const n of live) {
    if (n.date) years[n.date.getFullYear()] = (years[n.date.getFullYear()] ?? 0) + 1
    for (const t of n.tags) tags[t] = (tags[t] ?? 0) + 1
  }
  return {
    count: live.length,
    words: live.reduce((a, n) => a + words(n), 0),
    pinned: live.filter((n) => n.pinned).length,
    years: Object.entries(years),
    tags: Object.entries(tags).sort((a, b) => b[1] - a[1]),
    longest: [...live].sort((a, b) => words(b) - words(a)).slice(0, 5),
  }
}

export function mergeBook(mine, theirs) {
  const have = new Set(mine.tasks.map((t) => t.id))
  return {
    notes: mergeNotes(mine.notes, theirs.notes),
    tasks: [...mine.tasks, ...theirs.tasks.filter((t) => !have.has(t.id))],
  }
}

export const toMarkdown = (note) => `# ${note.title}\n\n_${note.stamp}_\n\n${toPlain(note.body)}\n`
