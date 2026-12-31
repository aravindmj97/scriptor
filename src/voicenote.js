// Turns one spoken instruction into a note, e.g.
// "Add a note. Keep the title as Groceries. Description: milk, next point eggs. Tag it home."
import { toHtml } from './parse.js'

const TITLE = /\b(?:(?:keep|set|make|give it)\s+)?(?:(?:the|a)\s+)?(?:title(?:\s+it)?|heading|call it)(?:\s+(?:should be|is|as|of))?\s*[:,]?\s+(.+?)(?=[.!?;\n]|,?\s+(?:and\s+)?(?:then\s+)?(?:the\s+)?(?:description|content|body)\b|$)[.!?;,]*/i
const BODY = /^(?:[\s,.]*(?:and|then|also)\b)*[\s,.]*(?:(?:add|write|put)\s+)?(?:(?:the|a)\s+)?(?:description|content|body)(?:\s+(?:should be|is|as))?\s*[:,.]?\s*/i
const COMMAND = /^\s*(?:(?:okay|ok|so|hey|please)[,.]?\s+)*(?:(?:add|create|make|write|start|take)\s+(?:me\s+)?(?:a|the)?\s*(?:new\s+)?(?:note|notes)(?:\s+(?:like this|with|where|that says))?[\s,.:]*)/i
const TAGS = /[.!?,;]?\s*\b(?:and\s+)?(?:tag it(?:\s+(?:as|with))?|add (?:the )?tags?|tags are)\s*[:,]?\s+([^.!?]+)[.!?]?\s*$/i

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1)

export function voiceNote(spoken) {
  // Speech recognition adds quote marks around cue words; they are never dictated on purpose.
  let rest = spoken.replace(/["“”]/g, '').trim().replace(COMMAND, '')
  let tags = []
  const tagged = TAGS.exec(rest)
  if (tagged) {
    tags = tagged[1].split(/,|\band\b/i).map((t) => t.trim().toLowerCase()).filter(Boolean)
    rest = rest.slice(0, tagged.index)
  }
  let title = ''
  const titled = TITLE.exec(rest)
  if (titled) {
    title = capital(titled[1].trim().replace(/^["“]|["”]$/g, ''))
    rest = `${rest.slice(0, titled.index)} ${rest.slice(titled.index + titled[0].length)}`
  }
  rest = rest.trim().replace(BODY, '')

  // Spoken layout words become real lines and bullets.
  const marked = rest
    .replace(/[,.;]?\s*\b(?:new paragraph|next paragraph)\b[,.;:]?\s*/gi, '\n\n')
    .replace(/[,.;]?\s*\b(?:new line|next line)\b[,.;:]?\s*/gi, '\n')
    .replace(/[,.;]?\s*\b(?:bullet point|new point|next point|next item)\b[,.;:]?\s*/gi, '\n• ')
  const lines = marked.split('\n').map((l) => l.trim()).map((l) => (l.startsWith('•') ? `• ${capital(l.slice(1).trim())}` : capital(l)))
  while (lines.length && !lines[0]) lines.shift()
  while (lines.length && !lines.at(-1)) lines.pop()

  let html = ''
  let plain = []
  let bullets = []
  const flush = () => {
    if (plain.length) html += toHtml(plain.join('\n'))
    if (bullets.length) html += `<ul>${bullets.map((b) => `<li>${toHtml(b).replace(/^<p dir="ltr">|<\/p>\n$/g, '')}</li>`).join('')}</ul>`
    plain = []
    bullets = []
  }
  for (const line of lines) {
    if (line.startsWith('• ')) {
      if (plain.length) flush()
      bullets.push(line.slice(2))
    } else {
      if (bullets.length) flush()
      plain.push(line)
    }
  }
  flush()
  return { title, html, tags }
}
