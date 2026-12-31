let worker
let next = 1
const listeners = new Map()

function start() {
  if (worker) return worker
  worker = new Worker(new URL('./speech.worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    listeners.get(data.id)?.(data)
    if (data.done) listeners.delete(data.id)
  }
  worker.onerror = (e) => {
    for (const listener of listeners.values()) listener({ error: e.message || 'The speech engine stopped', done: true })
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
  return id
}

export const VOICES = { af_heart: 'Heart (US)', af_bella: 'Bella (US)', am_michael: 'Michael (US)', bf_emma: 'Emma (UK)', bm_george: 'George (UK)' }

// Plays sentences as they are generated. Returns controls for this reading.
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

  const id = send({ type: 'speak', parts, speaker, speed }, (data) => {
    if (closed) return
    if (data.error) return close(), onError(data.error)
    if (data.done) return (finished = true), settle()
    const buffer = audio.createBuffer(1, data.audio.length, data.rate)
    buffer.copyToChannel(data.audio, 0)
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(audio.destination)
    at = Math.max(at, audio.currentTime + 0.05)
    source.start(at)
    at += buffer.duration + 0.18
    pending++
    source.onended = () => (pending--, settle())
    onStart()
  })

  return {
    pause: () => audio.suspend(),
    resume: () => audio.resume(),
    stop: () => {
      if (closed) return
      listeners.delete(id)
      worker?.postMessage({ type: 'cancel' })
      close()
    },
  }
}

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
