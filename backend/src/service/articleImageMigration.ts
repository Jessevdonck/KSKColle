import { prisma } from '../data/index'
import { externalizeContentImages, externalizeImageUrls, isDataUrl } from './articleImageService'

// Verplaatst artikelfoto's die nog als base64 in de database staan naar Cloudinary.
// Per artikel: eerst uploaden, dan pas de rij aanpassen. Daardoor is het veilig om
// dit opnieuw te draaien: wat al gemigreerd is, wordt overgeslagen.

export type MigrationResult = {
  articles: number
  images: number
  bytesBefore: number
  bytesAfter: number
}

const INLINE_BASE64 = /src=["']data:image\//i

export const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Id's van artikels met nog base64-foto's, zonder de foto's zelf in het geheugen te laden. */
const findArticleIdsWithBase64 = async (): Promise<number[]> => {
  const rows = await prisma.$queryRaw<{ article_id: number }[]>`
    SELECT article_id FROM Article
    WHERE (image_urls IS NOT NULL AND CAST(image_urls AS CHAR) LIKE '%data:image/%')
       OR content LIKE '%data:image/%'
    ORDER BY article_id
  `
  return rows.map((row) => Number(row.article_id))
}

export async function migrateArticleImages(
  { apply, log }: { apply: boolean; log: (message: string) => void },
): Promise<MigrationResult> {
  const result: MigrationResult = { articles: 0, images: 0, bytesBefore: 0, bytesAfter: 0 }

  for (const article_id of await findArticleIdsWithBase64()) {
    // Per artikel ophalen: houdt het geheugengebruik laag
    const article = await prisma.article.findUnique({
      where: { article_id },
      select: { title: true, content: true, image_urls: true },
    })
    if (!article) continue

    const images = (article.image_urls as string[] | null) ?? []
    const base64Images = images.filter(isDataUrl)
    if (base64Images.length === 0 && !INLINE_BASE64.test(article.content)) continue

    const before = JSON.stringify(images).length + article.content.length
    result.articles++
    result.images += base64Images.length
    result.bytesBefore += before
    log(`#${article_id} "${article.title}": ${base64Images.length} foto('s), ${mb(before)}`)

    if (!apply) continue

    const newImages = await externalizeImageUrls(images)
    const newContent = await externalizeContentImages(article.content)
    await prisma.article.update({
      where: { article_id },
      data: { image_urls: newImages, content: newContent },
    })
    const after = JSON.stringify(newImages).length + newContent.length
    result.bytesAfter += after
    log(`   -> gemigreerd, nu ${mb(after)}`)
  }

  // Ruimte van de oude rijen teruggeven aan het volume
  if (apply && result.articles > 0) {
    log('OPTIMIZE TABLE Article...')
    await prisma.$queryRawUnsafe('OPTIMIZE TABLE Article')
  }

  return result
}
