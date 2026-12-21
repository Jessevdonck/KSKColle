import { auth as googleAuth, drive as googleDrive, type drive_v3 } from '@googleapis/drive';
import { withShortLivedCache } from '../core/withShortLivedCache';

/**
 * Clubbladen (gescande PDF's) uit de gedeelde Drive-map "Clubblaadjes A4".
 * Een nieuw blad in die map verschijnt vanzelf op de website (na max. 10 minuten cache).
 *
 * De map moet gedeeld zijn met het serviceaccount uit GOOGLE_SERVICE_ACCOUNT_KEY
 * (zoals de fotomap). Andere map gebruiken: CLUBBLADEN_FOLDER_ID.
 */
const DEFAULT_FOLDER_ID = '1avwbGrEWUScDN1dVZJRAz0GMhEoBJVHI';
const CACHE_TTL_MS = 10 * 60_000;

let driveClient: drive_v3.Drive | null = null;

function getDrive(): drive_v3.Drive {
  if (driveClient) return driveClient;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!rawKey) throw new Error('GOOGLE_SERVICE_ACCOUNT_KEY is niet ingesteld');
  const client = new googleAuth.GoogleAuth({
    credentials: JSON.parse(rawKey),
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
  });
  driveClient = googleDrive({ version: 'v3', auth: client });
  return driveClient;
}

export interface Clubblad {
  slug: string;
  driveId: string;
  /** Bestandsnaam zonder .pdf */
  naam: string;
  jaargang: number | null;
  bis: boolean;
  nummer: number | null;
  periode: string | null;
  jaar: number | null;
  bytes: number | null;
}

/** "Clubblad Jaargang 2 Nr. 4 - april-mei 79" -> jaargang 2, nr. 4, periode "april-mei 1979" */
export function parseClubbladNaam(driveId: string, bestandsnaam: string, bytes: number | null): Clubblad {
  const naam = bestandsnaam.replace(/\.pdf$/i, '').trim();
  const m = naam.match(/jaargang\s*(\d+)\s*(x?\s*bis)?\s*,?\s*n(?:r|ummer)\.?\s*(\d+)(?:\s*[-–]\s*(.+))?$/i);
  if (!m) {
    return { slug: `clubblad-${driveId}`, driveId, naam, jaargang: null, bis: false, nummer: null, periode: null, jaar: null, bytes };
  }
  const jaargang = Number(m[1]);
  const bis = Boolean(m[2]);
  const nummer = Number(m[3]);
  let periode = m[4]?.trim() || null;
  if (periode) periode = periode.replace(/\b(\d{2})$/, (_, yy) => String(Number(yy) < 50 ? 2000 + Number(yy) : 1900 + Number(yy)));
  const jaren = periode?.match(/\b(19|20)\d{2}\b/g);
  return {
    slug: `clubblad-j${jaargang}${bis ? '-bis' : ''}-nr${nummer}`,
    driveId,
    naam,
    jaargang,
    bis,
    nummer,
    periode,
    jaar: jaren ? Number(jaren[jaren.length - 1]) : null,
    bytes,
  };
}

function sorteer(a: Clubblad, b: Clubblad): number {
  if (a.jaargang == null || b.jaargang == null) {
    if (a.jaargang != null) return -1;
    if (b.jaargang != null) return 1;
    return a.naam.localeCompare(b.naam, 'nl');
  }
  return a.jaargang - b.jaargang || Number(a.bis) - Number(b.bis) || (a.nummer ?? 0) - (b.nummer ?? 0);
}

export async function listClubbladen(): Promise<Clubblad[]> {
  const folderId = process.env.CLUBBLADEN_FOLDER_ID || DEFAULT_FOLDER_ID;
  return withShortLivedCache(`clubbladen:${folderId}`, CACHE_TTL_MS, async () => {
    const files: drive_v3.Schema$File[] = [];
    let pageToken: string | undefined;
    do {
      const params: drive_v3.Params$Resource$Files$List = {
        q: `'${folderId}' in parents and mimeType = 'application/pdf' and trashed = false`,
        fields: 'nextPageToken, files(id, name, size, createdTime)',
        pageSize: 1000,
        ...(pageToken ? { pageToken } : {}),
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      };
      const res = await getDrive().files.list(params);
      files.push(...(res.data.files || []));
      pageToken = res.data.nextPageToken || undefined;
    } while (pageToken);

    // Nieuwste eerst: bij twee bestanden met dezelfde jaargang/nummer (bv. een rechtgezette
    // versie die naast het origineel werd geüpload) toont de site de nieuwste.
    files.sort((a, b) => (b.createdTime || '').localeCompare(a.createdTime || ''));
    const gezien = new Set<string>();
    const bladen: Clubblad[] = [];
    for (const f of files) {
      if (!f.id || !f.name) continue;
      const blad = parseClubbladNaam(f.id, f.name, f.size ? Number(f.size) : null);
      if (gezien.has(blad.slug)) continue;
      gezien.add(blad.slug);
      bladen.push(blad);
    }
    return bladen.sort(sorteer);
  });
}
