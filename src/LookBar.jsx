import { useRef, useState } from 'react'
import { BANNERS, COLOURS, PICTURE_RULES, readPicture } from './look.js'

export default function LookBar({ look, onChange }) {
  const picker = useRef(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const set = (change) => onChange({ ...look, ...change })

  const add = async (file) => {
    if (!file) return
    setError('')
    try {
      set({ picture: await readPicture(file), banner: '' })
    } catch (e) {
      setError(e instanceof RangeError ? e.message : 'That file could not be read as a picture.')
    }
  }

  return (
    <div className="toolbar formats">
      <span className="hint">Note theme</span>
      <span className="swatches" role="group" aria-label="Border colour">
        {COLOURS.map((c, i) => (
          <button type="button" key={c} className={look.colour === c ? 'swatch on' : 'swatch'} style={{ background: c }} aria-label={`Border colour ${i + 1}`} onClick={() => set({ colour: look.colour === c ? '' : c })} />
        ))}
      </span>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Header picture{look.picture ? ': yours' : look.banner ? `: ${BANNERS[look.banner][0]}` : ''}
      </button>
      <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => (add(e.target.files[0]), (e.target.value = ''))} />
      {error && <span className="hint" role="alert">{error}</span>}
      {open && (
        <div className="headers">
          <button type="button" className={!look.banner && !look.picture ? 'thumb on' : 'thumb'} onClick={() => set({ banner: '', picture: '' })}>
            None
          </button>
          {Object.entries(BANNERS).map(([key, [name, src]]) => (
            <button type="button" key={key} className={look.banner === key ? 'thumb on' : 'thumb'} aria-label={name} title={name} onClick={() => set({ banner: key, picture: '' })}>
              <img src={src} alt="" />
            </button>
          ))}
          <button type="button" className={look.picture ? 'thumb on' : 'thumb'} onClick={() => picker.current.click()}>
            {look.picture ? <img src={look.picture} alt="Your picture" /> : '＋ Your own'}
          </button>
          <p className="hint">{PICTURE_RULES}</p>
        </div>
      )}
    </div>
  )
}
