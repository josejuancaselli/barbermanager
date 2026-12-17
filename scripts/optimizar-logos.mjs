// Reduce el peso de los logos de public/logos sin cambiar nombres ni formato.
// Guarda los originales en logos-originales/ (fuera de public, no se publican).
// Se puede ejecutar varias veces: siempre parte de los originales.
import sharp from 'sharp'
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'

const DIR = 'public/logos'
const BACKUP = 'logos-originales'

// Alto máximo en píxeles: el doble del tamaño con el que se muestran (pantallas de alta densidad).
const JOBS = [
  { file: 'logo-white.png', height: 180 },
  { file: 'logo-dark.png', height: 180 },
  { file: 'isotipo.png', height: 160 },
  { file: 'app-icon.png', height: 512 },
]

mkdirSync(BACKUP, { recursive: true })

for (const { file, height } of JOBS) {
  const src = `${DIR}/${file}`
  const bak = `${BACKUP}/${file}`
  if (!existsSync(src)) {
    console.log(`${file}: no existe, se omite`)
    continue
  }
  if (!existsSync(bak)) copyFileSync(src, bak)
  await sharp(bak)
    .resize({ height, withoutEnlargement: true })
    .png({ palette: true, quality: 90, compressionLevel: 9 })
    .toFile(src)
  const kb = (p) => `${Math.round(statSync(p).size / 1024)} kB`
  console.log(`${file}: ${kb(bak)} → ${kb(src)}`)
}