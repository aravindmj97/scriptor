import { useEffect, useRef, useState } from 'react'
import { BUILT_IN, importFont, loadFonts } from './fonts.js'

// Chosen to read well on both the light and the dark theme.
const INKS = ['#c0603a', '#4f8a5b', '#3f7cc4', '#9a5fb5', '#b8860b']
const MARKS = ['rgba(232, 200, 60, 0.4)', 'rgba(110, 180, 120, 0.4)', 'rgba(220, 120, 140, 0.4)']

// `apply` runs a formatting command on the text last selected in the note.
export default function FormatBar({ apply }) {
  const [fonts, setFonts] = useState([])
  const [error, setError] = useState('')
  const picker = useRef(null)
  useEffect(() => {
    loadFonts().then(setFonts)
  }, [])

  const button = (label, command, value, name) => (
    <button type="button" aria-label={name} title={name} onMouseDown={(e) => e.preventDefault()} onClick={() => apply(command, value)}>
      {label}
    </button>
  )
  const swatch = (colour, command, name) => (
    <button type="button" key={colour} className="swatch" style={{ background: colour }} aria-label={name} title={name} onMouseDown={(e) => e.preventDefault()} onClick={() => apply(command, colour)} />
  )

  const add = async (file) => {
    if (!file) return
    setError('')
    try {
      const name = await importFont(file)
      setFonts((list) => [...new Set([...list, name])])
      apply('fontName', `'${name}'`)
    } catch (e) {
      setError(e.message.includes('10 MB') ? e.message : 'That file could not be read as a font.')
    }
  }

  return (
    <div className="toolbar formats">
      {button(<b>B</b>, 'bold', null, 'Bold')}
      {button(<i>I</i>, 'italic', null, 'Italic')}
      {button(<u>U</u>, 'underline', null, 'Underline')}
      {button(<s>S</s>, 'strikeThrough', null, 'Strikethrough')}
      {button('H1', 'formatBlock', 'h2', 'Heading')}
      {button('H2', 'formatBlock', 'h3', 'Subheading')}
      {button('❝', 'formatBlock', 'blockquote', 'Quote')}
      {button('¶', 'formatBlock', 'p', 'Normal paragraph')}
      {button('• List', 'insertUnorderedList', null, 'Bulleted list')}
      {button('1. List', 'insertOrderedList', null, 'Numbered list')}
      <select
        aria-label="Font"
        value=""
        onChange={(e) => (e.target.value === 'import' ? picker.current.click() : apply('fontName', e.target.value))}
      >
        <option value="" disabled>Font</option>
        {Object.entries(BUILT_IN).map(([name, family]) => <option key={name} value={family}>{name}</option>)}
        {fonts.map((name) => <option key={name} value={`'${name}'`}>{name}</option>)}
        <option value="import">＋ Import a font…</option>
      </select>
      <input ref={picker} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={(e) => (add(e.target.files[0]), (e.target.value = ''))} />
      <span className="swatches" role="group" aria-label="Text colour">
        {INKS.map((c, i) => swatch(c, 'foreColor', `Text colour ${i + 1}`))}
        <input type="color" aria-label="Any text colour" title="Any text colour" onChange={(e) => apply('foreColor', e.target.value)} />
      </span>
      <span className="swatches" role="group" aria-label="Highlight">
        {MARKS.map((c, i) => swatch(c, 'hiliteColor', `Highlight ${i + 1}`))}
      </span>
      {button('Clear', 'removeFormat', null, 'Clear styling')}
      {error && <span className="hint" role="alert">{error}</span>}
    </div>
  )
}
