import ServiceError from '../core/serviceError';

/**
 * Masterpartijen voor de openingsverkenner, via de openingsdatabank van Lichess
 * (± 2 miljoen OTB-partijen van spelers vanaf 2200 FIDE).
 *
 * Lichess vraagt een API-token voor de explorer. Maak er een aan op
 * https://lichess.org/account/oauth/token (geen scopes nodig) en zet het in LICHESS_API_TOKEN.
 * We vragen het via de backend op, zodat het token nooit in de browser terechtkomt, en we
 * houden de antwoorden een dag bij: de masterdatabank verandert amper.
 */

const EXPLORER_URL = 'https://explorer.lichess.ovh/masters';
const CACHE_DUUR_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE = 5000;

type LichessSpeler = { name: string; rating: number };
type LichessAntwoord = {
  white: number;
  draws: number;
  black: number;
  opening?: { eco: string; name: string } | null;
  moves: { uci: string; san: string; white: number; draws: number; black: number; averageRating?: number }[];
  topGames?: {
    id: string;
    winner: 'white' | 'black' | null;
    white: LichessSpeler;
    black: LichessSpeler;
    year: number;
    month?: string;
  }[];
};

export type MasterStatistiek = {
  totaal: { wit: number; remise: number; zwart: number };
  zetten: { san: string; wit: number; remise: number; zwart: number; gemiddeldeRating: number | null }[];
  partijen: {
    id: string;
    url: string;
    winnaar: 'wit' | 'zwart' | null;
    wit: LichessSpeler;
    zwart: LichessSpeler;
    jaar: number;
  }[];
};

const cache = new Map<string, { tijd: number; data: MasterStatistiek }>();
// Na een 429 vraagt Lichess een minuut te wachten; tot dan meteen een fout geven
let pauzeTot = 0;

const omzetten = (a: LichessAntwoord): MasterStatistiek => ({
  totaal: { wit: a.white, remise: a.draws, zwart: a.black },
  zetten: a.moves.map((m) => ({
    san: m.san,
    wit: m.white,
    remise: m.draws,
    zwart: m.black,
    gemiddeldeRating: m.averageRating ?? null,
  })),
  partijen: (a.topGames ?? []).map((g) => ({
    id: g.id,
    url: `https://lichess.org/${g.id}`,
    winnaar: g.winner === 'white' ? 'wit' : g.winner === 'black' ? 'zwart' : null,
    wit: g.white,
    zwart: g.black,
    jaar: g.year,
  })),
});

export const getMasterStatistiek = async (fen: string): Promise<MasterStatistiek> => {
  // Zetnummers doen er niet toe voor de databank: zo delen meer stellingen dezelfde cache
  const sleutel = fen.split(' ').slice(0, 4).join(' ');
  const inCache = cache.get(sleutel);
  if (inCache && Date.now() - inCache.tijd < CACHE_DUUR_MS) return inCache.data;

  if (Date.now() < pauzeTot) {
    throw ServiceError.internalServerError('De masterdatabank is even overbelast. Probeer het zo opnieuw.');
  }

  const token = process.env.LICHESS_API_TOKEN;
  const begin = Date.now();
  let res: Response;
  try {
    res = await fetch(`${EXPLORER_URL}?fen=${encodeURIComponent(`${sleutel} 0 1`)}&moves=20&topGames=10`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw ServiceError.internalServerError('De masterdatabank is even niet bereikbaar.');
  }
  const duur = Date.now() - begin;
  if (duur > 1500) console.warn(`Lichess explorer was traag: ${duur} ms`);
  if (res.status === 429) pauzeTot = Date.now() + 60_000;
  if (!res.ok) {
    console.error(`Lichess explorer antwoordde ${res.status}${token ? '' : ' (geen LICHESS_API_TOKEN ingesteld)'}`);
    throw ServiceError.internalServerError('De masterdatabank is even niet bereikbaar.');
  }

  const data = omzetten((await res.json()) as LichessAntwoord);
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
  cache.set(sleutel, { tijd: Date.now(), data });
  return data;
};
