const PATHS = {
  home: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  notes: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  tasks: 'M4 6l2 2 3-3M4 16l2 2 3-3M12 7h8M12 17h8',
  insights: 'M5 20v-7M12 20V4M19 20v-10',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
  plus: 'M12 5v14M5 12h14',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v8',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  moon: 'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  save: 'M12 3v12m-5-5 5 5 5-5M5 21h14',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01',
  folder: 'M3 6h6l2 2h10v11H3z',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
}

export const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
)

const pines = (count, base, height, step) =>
  Array.from({ length: count }, (_, i) => {
    const x = i * step + ((i * 37) % 11)
    const h = height + ((i * 53) % 23)
    const y = base + ((i * 29) % 9)
    return `M${x} ${y - h}L${x + h * 0.22} ${y}L${x - h * 0.22} ${y}Z`
  }).join('')

export const Forest = () => (
  <svg className="forest" viewBox="0 0 800 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="800" height="220" fill="#8b978c" />
    <path d="M0 130 110 62 190 112 300 40 420 120 540 58 660 116 800 70V220H0Z" fill="#6c7a6f" />
    <path d="M0 160 140 108 260 150 400 100 520 158 670 112 800 150V220H0Z" fill="#4c5b4f" />
    <rect y="135" width="800" height="30" fill="#c5ccc2" opacity=".28" />
    <path d={pines(46, 188, 34, 18)} fill="#34423a" />
    <path d={pines(54, 222, 42, 15)} fill="#1f2a23" />
  </svg>
)
