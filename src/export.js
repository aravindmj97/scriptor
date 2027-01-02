// Turns a note into a single self-contained web page, used for HTML and PDF export.
import { readFonts } from './notebook.js'
import { headerTone, lookOf } from './look.js'
import { clean } from './sanitize.js'
import { day } from './format.js'
import { clock, voicesOf } from './voice.js'

const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const base64 = (buffer) => {
  const bytes = new Uint8Array(buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}

export async function toPage(note) {
  const body = clean(note.body)
  const look = lookOf(note.raw.theme)
  const light = look.header && (await headerTone(look.header).catch(() => 'dark')) === 'light'
  // Imported fonts travel inside the file, but only the ones this note uses.
  const fonts = ((await readFonts().catch(() => [])) ?? [])
    .filter((f) => body.includes(f.name))
    .map((f) => `@font-face{font-family:"${f.name}";src:url(data:font/ttf;base64,${base64(f.data)})}`)
    .join('')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:">
<title>${escape(note.title)}</title>
<style>${fonts}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:16px/1.7 -apple-system,system-ui,sans-serif;color:#1c221d;margin:0 auto;max-width:720px;padding:24px}
article{border:1px solid #dcdbd1;border-top:6px solid ${look.colour || '#242d25'};border-radius:16px;overflow:hidden}
header{position:relative;aspect-ratio:4/1}
header img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
header::after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 25%,rgba(10,14,10,.72))}
header h1{position:absolute;z-index:1;left:32px;right:32px;bottom:14px;margin:0;color:#fff;line-height:1.25}
header.light::after{background:linear-gradient(transparent 25%,rgba(255,253,246,.78))}
header.light h1{color:#141a15}
main{padding:8px 32px 28px;overflow-wrap:anywhere}
h1{margin:20px 0 0}small{color:#6f756c}
blockquote{margin:.6em 0;padding:2px 14px;border-left:3px solid #6f756c;color:#6f756c}
.plain{white-space:pre-wrap}
audio{display:block;width:100%;margin:6px 0}
@media print{audio{display:none}}
</style></head><body><article>
${look.header ? `<header class="${light ? 'light' : 'dark'}"><img alt="" src="${look.header}"><h1>${escape(note.title)}</h1></header>` : ''}
<main>${look.header ? '' : `<h1>${escape(note.title)}</h1>`}<small>${escape(day(note))}</small>
<div class="${/<\w+/.test(note.body) ? '' : 'plain'}">${body}</div>${voicesOf(note.raw)
    .map((v, i) => `<p><b>Voice note ${i + 1}</b> <small>${clock(v.seconds)}</small></p><audio controls src="${v.data}"></audio>${v.text ? `<blockquote>${escape(v.text)}</blockquote>` : ''}`)
    .join('')}</main>
</article></body></html>`
}

export function download(name, content, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// The desktop app renders the PDF and asks where to save it.
export async function savePdf(name, page) {
  const res = await fetch(`/__pdf/${encodeURIComponent(name)}`, { method: 'PUT', body: page })
  if (!res.ok) throw new Error('PDF export needs the desktop app.')
  return (await res.json()).saved
}
