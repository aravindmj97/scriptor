let worker
let next = 1
const listeners = new Map()

function start() {
  if (worker) return worker
  worker = new Worker(new URL('./speech.worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    listeners.get(data.id)?.(data)
    listeners.delete(data.id)
  }
  worker.onerror = (e) => {
    for (const listener of listeners.values()) listener({ error: e.message || 'The speech engine stopped' })
    listeners.clear()
    worker.terminate()
    worker = null
  }
  return worker
}

function send(message, listener, transfer) {
  const id = next++
  listeners.set(id, listener)
  start().postMessage({ ...message, id }, transfer)
}

export const VOICES = { af_heart: 'Heart (US)', af_bella: 'Bella (US)', am_michael: 'Michael (US)', bf_emma: 'Emma (UK)', bm_george: 'George (UK)' }

// Asks for one short phrase at a time and plays each as it arrives, so sound starts
// quickly and the next phrase is ready before this one ends.
export function speak(parts, speaker, speed, { onStart, onEnd, onError }) {
  const audio = new AudioContext()
  let at = 0
  let pending = 0
  let finished = false
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    audio.close()
  }
  const settle = () => finished && !pending && !closed && (close(), onEnd())

  const play = async () => {
    for (const text of parts) {
      const res = await fetch('/__speak', { method: 'PUT', body: JSON.stringify({ text, voice: speaker, speed }) })
      if (closed) return
      if (!res.ok) throw new Error((await res.text()) || 'Read aloud needs the desktop app')
      const samples = new Float32Array(await res.arrayBuffer())
      if (closed) return
      const buffer = audio.createBuffer(1, samples.length, Number(res.headers.get('X-Sample-Rate')))
      buffer.copyToChannel(samples, 0)
      const source = audio.createBufferSource()
      source.buffer = buffer
      source.connect(audio.destination)
      at = Math.max(at, audio.currentTime + 0.05)
      source.start(at)
      at += buffer.duration + 0.05
      pending++
      source.onended = () => (pending--, settle())
      onStart()
    }
    finished = true
    settle()
  }
  play().catch((e) => closed || (close(), onError(e.message)))

  return { pause: () => audio.suspend(), resume: () => audio.resume(), stop: close }
}

// Loads the voice model ahead of the click, once, as the pointer reaches Listen.
let warm
export const warmVoice = () =>
  (warm ??= fetch('/__speak', { method: 'PUT', body: JSON.stringify({ text: 'Hi.', voice: 'af_heart', speed: 1 }) })
    .then((res) => res.ok || (warm = null))
    .catch(() => (warm = null)))

// Turns a recording into text, entirely on this Mac.
export async function transcribe(blob) {
  const context = new AudioContext({ sampleRate: 16000 })
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer())
    const audio = decoded.getChannelData(0).slice()
    // The model invents words for silence, so a silent recording is not sent to it.
    if (!audio.some((v) => Math.abs(v) > 0.02)) return ''
    return await new Promise((resolve, reject) => {
      send({ type: 'transcribe', audio }, (data) => (data.error ? reject(new Error(data.error)) : resolve(data.text)), [audio.buffer])
    })
  } finally {
    context.close()
  }
}
