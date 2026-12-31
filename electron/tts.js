// The read-aloud engine: Kokoro running natively, in its own process so the window stays smooth.
import { env } from '@huggingface/transformers'
import { KokoroTTS } from 'kokoro-js'

env.allowLocalModels = true
env.allowRemoteModels = false
env.localModelPath = process.argv[2] + '/'

let model
const load = () => (model ??= KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }).catch((e) => ((model = null), Promise.reject(e))))

let queue = Promise.resolve() // one sentence at a time
process.parentPort.on('message', ({ data: { id, text, voice, speed } }) => {
  queue = queue.then(async () => {
    try {
      const { audio, sampling_rate } = await (await load()).generate(text, { voice, speed })
      process.parentPort.postMessage({ id, audio, rate: sampling_rate })
    } catch (e) {
      process.parentPort.postMessage({ id, error: String(e?.message ?? e) })
    }
  })
})
