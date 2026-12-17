import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Identificador único de este build: la app lo lleva adentro y version.json lo publica.
const buildId = Date.now().toString(36)

// update.config.json → { "force": true } recarga a todos de inmediato; false espera a que se cierre el modal abierto.
const readForce = () => {
  try {
    return JSON.parse(readFileSync('update.config.json', 'utf8')).force !== false
  } catch {
    return true
  }
}

const versionFile = () => ({
  name: 'version-file',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ id: buildId, force: readForce() }),
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), versionFile()],
  define: {
    'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId),
  },
})