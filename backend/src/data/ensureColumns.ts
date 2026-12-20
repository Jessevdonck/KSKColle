import type { PrismaClient } from '@prisma/client';
import { getLogger } from '../core/logging';

/**
 * Kolommen die nieuwer zijn dan de database (manuele migraties 000036-000040).
 * Bij het opstarten worden ze toegevoegd als ze nog niet bestaan, zodat een deploy
 * niet afhangt van het manueel uitvoeren van de SQL-scripts. Idempotent: een
 * kolom die al bestaat wordt overgeslagen.
 */
const KOLOMMEN: Array<{ tabel: string; kolom: string; definitie: string }> = [
  { tabel: 'CalendarEvent', kolom: 'locatie', definitie: 'VARCHAR(191) NULL' },
  { tabel: 'User', kolom: 'overleden', definitie: 'BOOLEAN NOT NULL DEFAULT FALSE' },
  { tabel: 'User', kolom: 'overlijdensjaar', definitie: 'INT NULL' },
  { tabel: 'User', kolom: 'jeugd_stap', definitie: 'TINYINT NULL' },
  { tabel: 'Notification', kolom: 'link', definitie: 'VARCHAR(255) NULL' },
  { tabel: 'User', kolom: 'wrapped_gezien', definitie: 'INT NULL' },
  { tabel: 'Participation', kolom: 'klasse_categorie', definitie: 'INT NULL' },
];

export async function ensureColumns(prisma: PrismaClient): Promise<void> {
  const logger = getLogger();
  for (const { tabel, kolom, definitie } of KOLOMMEN) {
    const bestaand = await prisma.$queryRawUnsafe<Array<{ n: bigint | number }>>(
      'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      tabel,
      kolom,
    );
    if (Number(bestaand[0]?.n ?? 0) > 0) continue;
    // Tabel- en kolomnamen komen uit de vaste lijst hierboven, niet van gebruikers
    await prisma.$executeRawUnsafe(`ALTER TABLE \`${tabel}\` ADD COLUMN \`${kolom}\` ${definitie}`);
    logger.info(`Kolom ${tabel}.${kolom} toegevoegd`);
  }
}
