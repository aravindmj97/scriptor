// Bundles the read-aloud engine for Node. Only the native ONNX runtime stays outside.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const VOICES = ['af_heart', 'af_bella', 'am_michael', 'bf_emma', 'bm_george']

export default defineConfig({
  publicDir: false,
  resolve: { alias: { sharp: fileURLToPath(new URL('./scripts/sharp-stub.js', import.meta.url)) } },
  ssr: { noExternal: true, external: ['onnxruntime-node', 'onnxruntime-common', 'electron'] },
  build: {
    ssr: true,
    outDir: 'dist/engine',
    target: 'node22',
    rollupOptions: { input: { tts: 'electron/tts.js', claude: 'electron/claude.js' }, external: ['electron'], output: { entryFileNames: '[name].mjs' } },
  },
  // The voice library looks for its voices in ../voices beside the engine.
  plugins: [
    {
      name: 'voices',
      closeBundle() {
        fs.mkdirSync('dist/voices', { recursive: true })
        for (const voice of VOICES) fs.copyFileSync(`node_modules/kokoro-js/voices/${voice}.bin`, `dist/voices/${voice}.bin`)
      },
    },
  ],
})
