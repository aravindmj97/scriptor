// Builds installers: node scripts/package.js <electron-builder arguments>
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { notesDir } from './notes-dir.js'

fs.mkdirSync('public/ort', { recursive: true })
for (const file of ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm'])
  fs.copyFileSync(`node_modules/onnxruntime-web/dist/${file}`, `public/ort/${file}`)

const require = createRequire(import.meta.url)
const run = (script, args) => execFileSync(process.execPath, [script, ...args], { stdio: 'inherit' })
run('node_modules/vite/bin/vite.js', ['build'])
run('node_modules/vite/bin/vite.js', ['build', '--config', 'vite.engine.config.js'])
// Installers go beside the notes, so the project folder stays clean.
run(require.resolve('electron-builder/cli.js'), [
  ...process.argv.slice(2),
  '--publish', 'never',
  ...(notesDir ? [`-c.directories.output=${notesDir}/installers`, `-c.extraMetadata.backupDir=${notesDir}`] : ['-c.directories.output=installers']),
])
