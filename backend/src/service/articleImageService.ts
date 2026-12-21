import sharp from 'sharp'
import {
  uploadArticleImage,
  getArticleImagePublicId,
  deleteArticleImage,
} from './cloudinaryService'

// Artikelfoto's werden vroeger als base64 in de database bewaard (soms MB's per
// artikel, en base64 is nog eens 33% groter dan het bestand). Nieuwe foto's gaan
// naar Cloudinary; in de database staat enkel nog de URL.

/** Langste zijde na verkleinen: ruim genoeg voor een artikel op een groot scherm. */
const MAX_DIMENSION = 1600

export const isDataUrl = (value: string): boolean => value.startsWith('data:image/')

const dataUrlToBuffer = (dataUrl: string): Buffer =>
  Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')

/** Verkleint een base64-foto, uploadt ze naar Cloudinary en geeft de URL terug. */
export const uploadDataUrl = async (dataUrl: string): Promise<string> => {
  const resized = await sharp(dataUrlToBuffer(dataUrl), { animated: true })
    .rotate() // EXIF-oriëntatie van gsm-foto's respecteren
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer()
  const { secure_url } = await uploadArticleImage(resized)
  return secure_url
}

/** Vervangt elke base64-foto in de lijst door een Cloudinary-URL. Gewone URL's blijven ongemoeid. */
export const externalizeImageUrls = async (images: string[]): Promise<string[]> => {
  const result: string[] = []
  // Na elkaar uploaden: houdt het geheugengebruik van de backend laag
  for (const image of images) {
    result.push(isDataUrl(image) ? await uploadDataUrl(image) : image)
  }
  return result
}

const INLINE_IMG_SRC = /(<img\b[^>]*\bsrc=["'])(data:image\/[^"']+)(["'])/gi

/** Vervangt base64-foto's die toch in de HTML van een artikel staan door Cloudinary-URL's. */
export const externalizeContentImages = async (html: string): Promise<string> => {
  const matches = [...html.matchAll(INLINE_IMG_SRC)]
  if (matches.length === 0) return html
  const replacements = new Map<string, string>()
  for (const [, , dataUrl] of matches) {
    if (!replacements.has(dataUrl!)) replacements.set(dataUrl!, await uploadDataUrl(dataUrl!))
  }
  return html.replace(INLINE_IMG_SRC, (_, before, dataUrl, after) => `${before}${replacements.get(dataUrl)}${after}`)
}

/** Verwijdert artikelfoto's van Cloudinary. Best effort: een mislukte opruiming mag een bewerking niet tegenhouden. */
export const deleteArticleImages = async (urls: string[]): Promise<void> => {
  for (const url of urls) {
    const publicId = getArticleImagePublicId(url)
    if (!publicId) continue
    try {
      await deleteArticleImage(publicId)
    } catch (error) {
      console.error(`Kon artikelfoto ${publicId} niet verwijderen van Cloudinary:`, error)
    }
  }
}

/** Cloudinary-URL met een transformatie (bv. thumbnail) ingevoegd; andere URL's blijven ongewijzigd. */
export const withCloudinaryTransform = (url: string, transform: string): string =>
  getArticleImagePublicId(url) ? url.replace('/image/upload/', `/image/upload/${transform}/`) : url
