/**
 * Loader voor next/image. De server verkleint zelf geen foto's meer: dat liet het geheugen
 * van ~105 MB naar ~750 MB lopen, en dat kwam niet meer vrij.
 *
 * - /images/...  : versies die tijdens de build zijn aangemaakt (scripts/verklein-afbeeldingen.mjs)
 * - Cloudinary   : Cloudinary verkleint zelf, via de URL
 * - al de rest   : ongewijzigd
 */
const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/
const LOKAAL = /^\/images\/(.+\.(?:jpe?g|png|webp))$/i

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  const cloudinary = CLOUDINARY.exec(src)
  if (cloudinary) return `${cloudinary[1]}f_auto,q_auto,c_limit,w_${width}/${cloudinary[2]}`

  const lokaal = LOKAAL.exec(src)
  if (!lokaal) return src

  // In dev bestaan de verkleinde versies niet; de query houdt enkel een waarschuwing van Next weg
  if (process.env.NODE_ENV !== 'production') return `${src}?w=${width}`
  return `/images/_klein/${lokaal[1]}-${width}.webp`
}
