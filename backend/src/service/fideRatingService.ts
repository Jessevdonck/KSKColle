import { prisma } from './data';
import { shortLivedCacheGet, shortLivedCacheSet } from '../core/shortLivedCache';

/**
 * FIDE-ratinghistoriek van een speler, opgehaald bij ratings.fide.com (dezelfde
 * gegevens als de grafiek op het FIDE-profiel) en een tijd in het geheugen bewaard.
 * FIDE publiceert maandelijks, dus een halve dag cachen is ruim voldoende.
 */

export type FideRatingPoint = {
  /** "YYYY-MM" */
  period: string;
  /** Standaard (klassiek) */
  rating: number | null;
  rapid: number | null;
  blitz: number | null;
};

export type FideHistory = {
  fide_id: number | null;
  items: FideRatingPoint[];
};

const CACHE_OK_MS = 12 * 60 * 60 * 1000;
/** Bij een fout bij FIDE niet bij elk profielbezoek opnieuw proberen */
const CACHE_FAIL_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 8000;

const MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

/** "2003-Apr" -> "2003-04" */
const toPeriod = (raw: unknown): string | null => {
  const m = /^(\d{4})-([A-Za-z]{3})/.exec(String(raw ?? ''));
  if (!m?.[1] || !m[2]) return null;
  const month = MONTHS[m[2].toLowerCase()];
  return month ? `${m[1]}-${month}` : null;
};

const toRating = (raw: unknown): number | null => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export async function fetchFromFide(fideId: number): Promise<FideRatingPoint[]> {
  const res = await fetch(
    `https://ratings.fide.com/a_chart_data.phtml?event=${fideId}&period=0`,
    {
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!res.ok) throw new Error(`FIDE antwoordde ${res.status}`);
  // Het antwoord begint met een BOM
  const text = (await res.text()).replace(/^﻿/, '').trim();
  const rows: unknown = text ? JSON.parse(text) : [];
  if (!Array.isArray(rows)) return [];

  const byPeriod = new Map<string, FideRatingPoint>();
  for (const r of rows as Record<string, unknown>[]) {
    const period = toPeriod(r.date_2);
    if (!period) continue;
    const point = {
      period,
      rating: toRating(r.rating),
      rapid: toRating(r.rapid_rtng),
      blitz: toRating(r.blitz_rtng),
    };
    if (point.rating || point.rapid || point.blitz) byPeriod.set(period, point);
  }
  return [...byPeriod.values()].sort((a, b) => a.period.localeCompare(b.period));
}

export async function getFideHistoryForUser(userId: number): Promise<FideHistory> {
  const user = await prisma.user.findUnique({
    where: { user_id: userId },
    select: { fide_id: true },
  });
  const fideId = user?.fide_id ?? null;
  if (!fideId) return { fide_id: null, items: [] };

  const key = `fide:history:${fideId}`;
  const cached = shortLivedCacheGet<FideRatingPoint[]>(key);
  if (cached) return { fide_id: fideId, items: cached };

  try {
    const items = await fetchFromFide(fideId);
    shortLivedCacheSet(key, items, CACHE_OK_MS);
    return { fide_id: fideId, items };
  } catch (error) {
    console.error(`FIDE-historiek ophalen mislukt voor ${fideId}:`, error);
    shortLivedCacheSet(key, [], CACHE_FAIL_MS);
    return { fide_id: fideId, items: [] };
  }
}
