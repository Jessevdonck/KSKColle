/**
 * Maakt van elke foto in public/images verkleinde webp-versies in public/images/_klein.
 * Draait vanzelf bij `npm run build`; lib/imageLoader.ts verwijst ernaar.
 */
import { copyFile, mkdir, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { DEVICE_SIZES, IMAGE_SIZES } from '../lib/afbeeldingBreedtes.mjs'

const BRON = fileURLToPath(new URL('../public/images', import.meta.url))
const DOEL = path.join(BRON, '_klein')
const BREEDTES = [...IMAGE_SIZES, ...DEVICE_SIZES].sort((a, b) => a - b)
const TEGELIJK = 4

const mtime = (bestand) => stat(bestand).then((s) => s.mtimeMs, () => 0)

async function verklein(relatief) {
  const bron = path.join(BRON, relatief)
  const doel = (breedte) => path.join(DOEL, `${relatief}-${breedte}.webp`)

  // De grootste versie wordt als laatste geschreven: is die recent genoeg, dan is alles er
  if ((await mtime(doel(BREEDTES.at(-1)))) > (await mtime(bron))) return false

  await mkdir(path.dirname(doel(0)), { recursive: true })
  const { autoOrient } = await sharp(bron).metadata()
  let volledig // versie op originele grootte, voor alle breedtes die groter zijn dan de foto
  for (const breedte of BREEDTES) {
    if (volledig) {
      await copyFile(volledig, doel(breedte))
      continue
    }
    await sharp(bron)
      .autoOrient()
      .resize({ width: breedte, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(doel(breedte))
    if (breedte >= autoOrient.width) volledig = doel(breedte)
  }
  return true
}

const start = Date.now()
const fotos = (await readdir(BRON, { recursive: true })).filter(
  (f) => /\.(jpe?g|png|webp)$/i.test(f) && !f.startsWith('_klein'),
)

const wachtrij = [...fotos]
let gemaakt = 0
await Promise.all(
  Array.from({ length: TEGELIJK }, async () => {
    for (let foto; (foto = wachtrij.pop()); ) if (await verklein(foto)) gemaakt++
  }),
)
console.log(`Afbeeldingen: ${gemaakt} van ${fotos.length} foto's verkleind in ${((Date.now() - start) / 1000).toFixed(1)}s`)
