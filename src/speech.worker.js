// Turns recordings into text (Whisper) on this Mac. Nothing here goes to the internet:
// the model comes from /models and the runtime from /ort.
import { env, pipeline } from '@huggingface/transformers'

env.allowLocalModels = true
env.allowRemoteModels = false
env.localModelPath = '/models/'
env.useBrowserCache = false
env.backends.onnx.wasm.wasmPaths = new URL('/ort/', self.location.href).href

let model
const ear = () => (model ??= pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', { dtype: 'q8', device: 'wasm' }).catch((e) => ((model = null), Promise.reject(e))))

let queue = Promise.resolve() // one model run at a time
onmessage = ({ data: { id, audio } }) => {
  queue = queue.then(async () => {
    try {
      const { text } = await (await ear())(audio, { chunk_length_s: 30, stride_length_s: 5 })
      postMessage({ id, text: text.trim() })
    } catch (e) {
      postMessage({ id, error: String(e?.message ?? e) })
    }
  })
}
