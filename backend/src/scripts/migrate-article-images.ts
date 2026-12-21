/* scripts/migrate-article-images.ts
 * Run: npm run migrate-article-images              (droge run: toont enkel wat er zou gebeuren)
 *      npm run migrate-article-images -- --apply   (uploadt echt en past de database aan)
 *
 * Verplaatst artikelfoto's die als base64 in de database staan naar Cloudinary
 * en bewaart enkel nog de URL. Per artikel: eerst uploaden, dan pas de rij
 * aanpassen, dus een onderbroken run kan gewoon opnieuw gestart worden.
 * Na een geslaagde run: OPTIMIZE TABLE om de vrijgekomen ruimte terug te geven.
 */
import { prisma } from '../data/index';
import { externalizeContentImages, externalizeImageUrls, isDataUrl } from '../service/articleImageService';

const apply = process.argv.includes('--apply');
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function main() {
  // Enkel id's ophalen: de foto's zelf laden we per artikel, om het geheugen laag te houden
  const ids = await prisma.article.findMany({ select: { article_id: true }, orderBy: { article_id: 'asc' } });

  let articlesWithBase64 = 0;
  let imageCount = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;

  for (const { article_id } of ids) {
    const article = await prisma.article.findUnique({
      where: { article_id },
      select: { title: true, content: true, image_urls: true },
    });
    if (!article) continue;

    const images = (article.image_urls as string[] | null) ?? [];
    const base64Images = images.filter(isDataUrl);
    const contentHasBase64 = /src=["']data:image\//i.test(article.content);
    if (base64Images.length === 0 && !contentHasBase64) continue;

    const before = JSON.stringify(images).length + article.content.length;
    articlesWithBase64++;
    imageCount += base64Images.length;
    bytesBefore += before;
    console.log(`#${article_id} "${article.title}": ${base64Images.length} foto('s), ${mb(before)}`);

    if (!apply) continue;

    const newImages = await externalizeImageUrls(images);
    const newContent = await externalizeContentImages(article.content);
    await prisma.article.update({
      where: { article_id },
      data: {
        image_urls: newImages,
        content: newContent,
      },
    });
    const after = JSON.stringify(newImages).length + newContent.length;
    bytesAfter += after;
    console.log(`   -> gemigreerd, nu ${mb(after)}`);
  }

  console.log('');
  console.log(`${articlesWithBase64} artikels met base64-foto's, ${imageCount} foto's, samen ${mb(bytesBefore)}`);
  if (apply) {
    console.log(`Na migratie: ${mb(bytesAfter)}. Ruimte teruggeven aan het volume met OPTIMIZE TABLE...`);
    await prisma.$queryRawUnsafe('OPTIMIZE TABLE Article');
    console.log('Klaar.');
  } else {
    console.log('Droge run: er is niets gewijzigd. Voeg --apply toe om echt te migreren.');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
