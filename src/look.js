// A note's look: an accent colour and a header picture, stored on the note as `theme`.
export const COLOURS = ['#c0603a', '#4f8a5b', '#3f7cc4', '#9a5fb5', '#b8860b', '#c2556f']

// Every header is 4:1, the same shape a picture of your own is trimmed to.
const svg = (sky, body) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200" width="1600" height="400"><rect width="800" height="200" fill="${sky}"/>${body}</svg>`)}`
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`
const circle = (x, y, r, fill, opacity = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`
const many = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')
const hill = (y, lift, fill) => path(`M0 ${y}Q200 ${y - lift} 400 ${y}T800 ${y}V200H0Z`, fill)
const pine = (x, y, h, fill) => path(`M${x} ${y - h}L${x + h * 0.3} ${y}H${x - h * 0.3}Z`, fill)

export const BANNERS = {
  forest: ['Forest', svg('#aab5a6', path('M0 130 140 60 260 120 390 45 520 125 660 62 800 130V200H0Z', '#6c7a6f') + many(40, (i) => pine(i * 21, 200, 55 + ((i * 17) % 30), '#2c3a31')))],
  sunrise: ['Sunrise', svg('#f1d9b5', circle(400, 160, 80, '#e8845a') + hill(160, 50, '#9c5a47'))],
  ocean: ['Ocean', svg('#cfe1ea', hill(105, 30, '#8fb8d2') + hill(135, 30, '#5d8db0') + hill(165, 30, '#35648a'))],
  night: ['Night', svg('#1f2540', circle(650, 62, 26, '#f3efd8') + many(40, (i) => circle((i * 137) % 800, (i * 71) % 170, 1.5 + (i % 3) * 0.6, '#f3efd8', 0.8)) + hill(185, 30, '#12172b'))],
  dots: ['Dots', svg('#e9e6da', many(29 * 8, (i) => circle((i % 29) * 28 + 8, Math.floor(i / 29) * 28 + 6, 4, '#8b978c')))],
  dunes: ['Dunes', svg('#f6e3c1', circle(640, 55, 30, '#f2b15c') + hill(130, 70, '#e0b475') + hill(165, 45, '#c48f52'))],
  snow: ['Snow peaks', svg('#c9d8e6', path('M0 200 190 45 330 200Z', '#62788f') + path('M190 45 152 77 178 72 195 90 212 73 228 87Z', '#fff') + path('M230 200 470 30 720 200Z', '#4a5f78') + path('M470 30 425 62 455 58 474 80 495 60 517 62Z', '#fff') + hill(188, 24, '#eef3f7'))],
  meadow: ['Meadow', svg('#d9ecf2', hill(140, 45, '#9cc27a') + hill(170, 35, '#6f9e55') + many(34, (i) => circle((i * 97) % 800, 168 + ((i * 13) % 28), 3, ['#fff', '#f4d35e', '#e8849a'][i % 3])))],
  city: ['City dusk', svg('#e7b7a0', circle(120, 70, 34, '#f8e1b8') + many(18, (i) => `<rect x="${i * 46}" y="${200 - 50 - ((i * 41) % 90)}" width="38" height="${50 + ((i * 41) % 90)}" fill="#3b3550"/>`) + many(70, (i) => `<rect x="${(i % 18) * 46 + 8 + (i % 2) * 14}" y="${165 + ((i * 7) % 3) * 10}" width="5" height="5" fill="#f4d35e"/>`))],
  aurora: ['Aurora', svg('#0f1b2d', path('M0 90Q200 20 400 80T800 50V95Q600 150 400 120T0 140Z', '#2f8f74') + path('M0 60Q220 0 420 55T800 25V45Q600 100 400 80T0 100Z', '#6fd0a0') + many(30, (i) => circle((i * 149) % 800, (i * 37) % 110, 1.3, '#fff')) + hill(182, 36, '#08111d'))],
  leaves: ['Leaves', svg('#e8ecdf', many(46, (i) => `<ellipse cx="${(i * 89) % 820}" cy="${(i * 53) % 210}" rx="26" ry="11" fill="${['#6f8f66', '#93ab82', '#4d6b4a'][i % 3]}" transform="rotate(${(i * 47) % 180} ${(i * 89) % 820} ${(i * 53) % 210})"/>`))],
  blossom: ['Blossom', svg('#f7e4e6', many(30, (i) => { const x = (i * 113) % 800, y = (i * 59) % 200; return many(5, (p) => circle(x + 9 * Math.cos(p * 1.257), y + 9 * Math.sin(p * 1.257), 7, '#e79bab', 0.85)) + circle(x, y, 4, '#f4d35e') }))],
  paper: ['Ruled paper', svg('#fbf8ee', many(7, (i) => `<path d="M0 ${30 + i * 26}H800" stroke="#b7c9d9" stroke-width="2"/>`) + '<path d="M90 0V200" stroke="#d98c8c" stroke-width="2"/>')],
  waves: ['Terracotta', svg('#b4532a', many(6, (i) => `<path d="M0 ${20 + i * 34}Q100 ${-14 + i * 34} 200 ${20 + i * 34}T400 ${20 + i * 34}T600 ${20 + i * 34}T800 ${20 + i * 34}" fill="none" stroke="#f6d7c3" stroke-width="5" opacity=".6"/>`))],
}

export const PICTURE_RULES = 'Landscape only: at least 1200 × 300 pixels, between 3:1 and 5:1 wide. Ideal size 1600 × 400.'

export function pictureProblem(width, height) {
  if (width <= height) return 'That picture is not landscape.'
  if (width < 1200 || height < 300) return `That picture is ${width} × ${height}. It needs at least 1200 × 300.`
  const ratio = width / height
  if (ratio < 3 || ratio > 5) return `That picture is ${width} × ${height}. It needs to be between 3 and 5 times wider than tall.`
  return ''
}

const PICTURE = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/

// Only known banners, plain hex colours and embedded pictures are accepted from a file.
export function lookOf(theme) {
  const colour = /^#[0-9a-f]{6}$/i.test(theme?.colour) ? theme.colour : ''
  const picture = PICTURE.test(theme?.picture) ? theme.picture : ''
  const banner = Object.hasOwn(BANNERS, theme?.banner ?? '') ? theme.banner : ''
  return { colour, picture, banner, header: picture || BANNERS[banner]?.[1] || '' }
}

export const themeFrom = ({ colour, banner, picture }) =>
  colour || banner || picture ? { ...(colour && { colour }), ...(banner && { banner }), ...(picture && { picture }) } : undefined

// 'light' if the pixels (RGBA) are bright enough to need dark text on them.
export function toneOf(pixels) {
  const linear = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4)
  let sum = 0
  for (let i = 0; i < pixels.length; i += 4) sum += 0.2126 * linear(pixels[i]) + 0.7152 * linear(pixels[i + 1]) + 0.0722 * linear(pixels[i + 2])
  return sum / (pixels.length / 4) > 0.3 ? 'light' : 'dark'
}

const tones = new Map()

// Looks only where the title sits: the lower left of the header.
export async function headerTone(src) {
  if (!tones.has(src)) {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 80
    canvas.height = 20
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0, 80, 20)
    tones.set(src, toneOf(context.getImageData(0, 11, 48, 9).data))
  }
  return tones.get(src)
}

// Accepts only pictures that fit the rules, then trims to 4:1 and shrinks to 1600 × 400.
export async function readPicture(file) {
  const bitmap = await createImageBitmap(file)
  const problem = pictureProblem(bitmap.width, bitmap.height)
  if (problem) throw new RangeError(problem)
  const width = Math.min(bitmap.width, bitmap.height * 4)
  const height = width / 4
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 400
  canvas.getContext('2d').drawImage(bitmap, (bitmap.width - width) / 2, (bitmap.height - height) / 2, width, height, 0, 0, 1600, 400)
  return canvas.toDataURL('image/jpeg', 0.82)
}
