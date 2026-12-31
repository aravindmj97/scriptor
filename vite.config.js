import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { notesDir } from './scripts/notes-dir.js'
import { listBackups, saveBackup } from './electron/backups.js'

// Lists and serves backup files in this folder, in the local dev server only.
const backups = () => ({
  name: 'local-backups',
  configureServer(server) {
    const root = notesDir ?? server.config.root
    server.middlewares.use('/__backups', (req, res) => {
      const names = listBackups(root)
      const file = decodeURIComponent(req.url.split('?')[0].slice(1))
      if (req.method === 'PUT') {
        const chunks = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => {
          try {
            saveBackup(root, file, Buffer.concat(chunks).toString())
            res.statusCode = 201
          } catch {
            res.statusCode = 400
          }
          res.end()
        })
        return
      }
      if (file && !names.includes(file)) {
        res.statusCode = 404
        return res.end()
      }
      res.setHeader('Cache-Control', 'no-store')
      res.end(file ? fs.readFileSync(path.join(root, file)) : JSON.stringify(names))
    })
  },
})

// The speech runtime already ships in public/ort, so drop the second copy Vite would add.
const oneRuntimeCopy = () => ({
  name: 'one-runtime-copy',
  generateBundle(_options, bundle) {
    for (const name of Object.keys(bundle)) if (name.endsWith('.wasm')) delete bundle[name]
  },
})

export default defineConfig({
  plugins: [react(), backups(), oneRuntimeCopy()],
  worker: { format: 'es', plugins: () => [oneRuntimeCopy()] },
  server: { host: 'localhost', port: 5173 },
})
