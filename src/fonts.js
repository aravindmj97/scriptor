// Fonts you import are kept on this computer, in the app's database.
import { readFonts, writeFonts } from './notebook.js'

export const BUILT_IN = {
  Serif: "Georgia, 'Times New Roman', serif",
  Elegant: "'Iowan Old Style', Palatino, serif",
  Handwritten: "'Bradley Hand', Noteworthy, cursive",
  Rounded: "'Arial Rounded MT Bold', ui-rounded, sans-serif",
  Mono: "Menlo, Consolas, monospace",
}

async function register({ name, data }) {
  const face = await new FontFace(name, data.slice(0)).load() // rejects if it is not a font
  document.fonts.add(face)
}

export async function loadFonts() {
  const fonts = (await readFonts()) ?? []
  await Promise.all(fonts.map((f) => register(f).catch(() => {})))
  return fonts.map((f) => f.name)
}

export async function importFont(file) {
  const name = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[^\p{L}\p{N} _-]/gu, ' ').trim() || 'My font'
  if (file.size > 10e6) throw new Error('That font file is larger than 10 MB.')
  const font = { name, data: await file.arrayBuffer() }
  await register(font)
  const others = ((await readFonts()) ?? []).filter((f) => f.name !== name)
  await writeFonts([...others, font])
  return name
}
