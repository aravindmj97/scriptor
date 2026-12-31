// Passes phrases to the engine and returns their audio.
import { utilityProcess } from 'electron'
import path from 'node:path'

const VOICES = ['af_heart', 'af_bella', 'am_michael', 'bf_emma', 'bm_george']
const IDLE = 5 * 60 * 1000 // free the model's memory after five quiet minutes

let engine
let idle
let next = 1
const waiting = new Map()

function start(script, models) {
  if (engine) return engine
  engine = utilityProcess.fork(script, [models], { serviceName: 'Scriptor voice' })
  engine.on('message', (data) => {
    waiting.get(data.id)?.(data)
    waiting.delete(data.id)
  })
  engine.on('exit', () => {
    engine = null
    for (const answer of waiting.values()) answer({ error: 'The voice engine stopped' })
    waiting.clear()
  })
  return engine
}

export async function speakPhrase(request, root, models) {
  const { text, voice, speed } = await request.json()
  if (typeof text !== 'string' || !text || text.length > 600 || !VOICES.includes(voice) || !(speed >= 0.5 && speed <= 2)) return new Response(null, { status: 400 })
  const id = next++
  const answer = await new Promise((resolve) => {
    waiting.set(id, resolve)
    start(path.join(root, 'dist', 'engine', 'tts.mjs'), models).postMessage({ id, text, voice, speed })
  })
  clearTimeout(idle)
  idle = setTimeout(() => engine?.kill(), IDLE)
  if (answer.error) return new Response(answer.error, { status: 500 })
  return new Response(Buffer.from(answer.audio.buffer, answer.audio.byteOffset, answer.audio.byteLength), { headers: { 'X-Sample-Rate': String(answer.rate) } })
}
