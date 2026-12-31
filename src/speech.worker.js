// Runs both voice models on this Mac. Nothing here goes to the internet:
// models come from /models (the project folder) and the runtime from /ort.
import { env, pipeline } from '@huggingface/transformers'
import { KokoroTTS } from 'kokoro-js'

env.allowLocalModels = true
env.allowRemoteModels = false
env.localModelPath = '/models/'
env.useBrowserCache = false
env.backends.onnx.wasm.wasmPaths = new URL('/ort/', self.location.href).href

// The voice library asks Hugging Face for voice files by URL; answer from disk instead.
const REMOTE = 'https://huggingface.co/'
const realFetch = self.fetch.bind(self)
self.fetch = (input, init) => {
  const url = String(input?.url ?? input)
  return realFetch(url.startsWith(REMOTE) ? `/models/${url.slice(REMOTE.length).replace('/resolve/main/', '/')}` : input, init)
}

const once = (load) => {
  let promise
  return () => (promise ??= load().catch((e) => ((promise = null), Promise.reject(e))))
}
const voice = once(() => KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'wasm' }))
const ear = once(() => pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', { dtype: 'q8', device: 'wasm' }))

let wanted = 0 // the reading the page currently wants
let queue = Promise.resolve() // one model run at a time

const jobs = {
  async speak({ id, parts, speaker, speed }) {
    const tts = await voice()
    for (const part of parts) {
      if (id !== wanted) return
      const { audio, sampling_rate } = await tts.generate(part, { voice: speaker, speed })
      if (id !== wanted) return
      postMessage({ id, audio, rate: sampling_rate }, [audio.buffer])
    }
    postMessage({ id, done: true })
  },
  async transcribe({ id, audio }) {
    const listen = await ear()
    const { text } = await listen(audio, { chunk_length_s: 30, stride_length_s: 5 })
    postMessage({ id, text: text.trim(), done: true })
  },
}

onmessage = ({ data }) => {
  if (data.type === 'cancel') return void (wanted = 0)
  if (data.type === 'speak') wanted = data.id
  queue = queue.then(() => jobs[data.type](data)).catch((e) => postMessage({ id: data.id, error: String(e?.message ?? e), done: true }))
}
