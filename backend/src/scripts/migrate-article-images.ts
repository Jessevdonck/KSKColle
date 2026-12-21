/* scripts/migrate-article-images.ts
 * Run: npm run migrate-article-images              (droge run: toont enkel wat er zou gebeuren)
 *      npm run migrate-article-images -- --apply   (uploadt echt en past de database aan)
 *
 * Verplaatst artikelfoto's die als base64 in de database staan naar Cloudinary
 * en bewaart enkel nog de URL. De backend doet dit ook zelf bij het opstarten
 * in productie (zie createServer.ts); dit script is er voor een manuele run.
 */
import { prisma } from '../data/index';
import { migrateArticleImages, mb } from '../service/articleImageMigration';

const apply = process.argv.includes('--apply');

migrateArticleImages({ apply, log: console.log })
  .then((r) => {
    console.log('');
    console.log(`${r.articles} artikels met base64-foto's, ${r.images} foto's, samen ${mb(r.bytesBefore)}`);
    if (apply) console.log(`Na migratie: ${mb(r.bytesAfter)}.`);
    else console.log('Droge run: er is niets gewijzigd. Voeg --apply toe om echt te migreren.');
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
