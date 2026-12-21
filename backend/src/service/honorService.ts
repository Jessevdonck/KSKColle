import { prisma } from './data';
import handleDBError from './handleDBError';

export interface PodiumEntry {
  user_id: number;
  position: number; // 1, 2 of 3
}

/**
 * Leg het podium van een afgesloten toernooi vast in de erelijst.
 * Wordt aangeroepen bij het afsluiten; bestaande entries voor dit toernooi
 * worden vervangen zodat opnieuw afsluiten geen duplicaten oplevert.
 *
 * Als de client geen podium meestuurt, wordt een fallback berekend op basis
 * van de deelnamegegevens (score, tie-break, wins). De frontend-berekening
 * is leidend omdat die alle speciale gevallen kent (Lente SB², blitz, ...).
 */
export async function saveTournamentPodium(
  tournamentId: number,
  podium?: PodiumEntry[],
): Promise<void> {
  try {
    let entries = (podium ?? [])
      .filter((e) => e.position >= 1 && e.position <= 3)
      .slice(0, 3);

    if (entries.length === 0) {
      entries = await computeFallbackPodium(tournamentId);
    }

    if (entries.length === 0) return;

    // Alleen effectieve deelnemers kunnen op het podium staan
    const participants = await prisma.participation.findMany({
      where: { tournament_id: tournamentId },
      select: { user_id: true },
    });
    const participantIds = new Set(participants.map((p) => p.user_id));
    entries = entries.filter((e) => participantIds.has(e.user_id));

    // Jaar van afsluiting: datum van de laatste ronde, anders vandaag
    const lastRound = await prisma.round.findFirst({
      where: { tournament_id: tournamentId },
      orderBy: { ronde_datum: 'desc' },
      select: { ronde_datum: true },
    });
    // Seizoen ("Herfstcompetitie 2026-2027") telt voor het eindjaar, zoals in de erelijsten
    const tour = await prisma.tournament.findUnique({ where: { tournament_id: tournamentId }, select: { naam: true } });
    const jaar = jaarVanToernooi(tour?.naam ?? '', lastRound?.ronde_datum) ?? new Date().getFullYear();

    await prisma.$transaction([
      prisma.tournamentHonor.deleteMany({
        where: { tournament_id: tournamentId },
      }),
      prisma.tournamentHonor.createMany({
        data: entries.map((e) => ({
          tournament_id: tournamentId,
          user_id: e.user_id,
          position: e.position,
          jaar,
        })),
      }),
    ]);
  } catch (error) {
    throw handleDBError(error);
  }
}

/**
 * Fallback wanneer geen podium is meegestuurd: top 3 op score,
 * dan tie-break, dan aantal overwinningen.
 */
async function computeFallbackPodium(
  tournamentId: number,
): Promise<PodiumEntry[]> {
  const participations = await prisma.participation.findMany({
    where: { tournament_id: tournamentId },
    select: {
      user_id: true,
      score: true,
      tie_break: true,
      wins: true,
    },
  });

  return participations
    .sort(
      (a, b) =>
        (b.score ?? 0) - (a.score ?? 0) ||
        (b.tie_break ?? 0) - (a.tie_break ?? 0) ||
        (b.wins ?? 0) - (a.wins ?? 0),
    )
    .slice(0, 3)
    .map((p, index) => ({ user_id: p.user_id, position: index + 1 }));
}

/**
 * Palmares van één speler: alle podiumplaatsen, meest recente eerst.
 */
export async function getHonorsForUser(userId: number) {
  try {
    return await prisma.tournamentHonor.findMany({
      where: { user_id: userId },
      select: {
        honor_id: true,
        position: true,
        jaar: true,
        tournament: {
          select: {
            tournament_id: true,
            naam: true,
            class_name: true,
            is_youth: true,
          },
        },
      },
      orderBy: [{ jaar: 'desc' }, { position: 'asc' }],
    });
  } catch (error) {
    throw handleDBError(error);
  }
}

/**
 * Jaar van een toernooi zoals in de erelijsten en het palmares: het (laatste) jaartal uit de
 * naam ("Herfstcompetitie 2026-2027" -> 2027), anders het jaar van de laatste ronde.
 */
const jaarVanToernooi = (naam: string, laatsteRonde?: Date | null): number | null => {
  const jaar = naam.match(/(19|20)\d{2}/g)?.at(-1);
  if (jaar) return Number(jaar);
  return laatsteRonde ? laatsteRonde.getFullYear() : null;
};

/** Competities die niet afgewerkt raakten: geen podium in de erelijsten (zoals in het palmares). */
const NIET_AFGEWERKT = ['herfstcompetitie 2020-2021'];

/** "Derde Klasse Finale" / "Derde Klasse Terugronde A" -> "Derde Klasse" (de beslissende reeks) */
const klasseZonderReeks = (className: string | null): string | null =>
  className?.trim().replace(/\s+(finale|terugronde\s+a)$/i, '') ?? null;

type PodiumUser = { user_id: number; voornaam: string; achternaam: string };
type ErelijstPodium = {
  tournament_id: number;
  naam: string;
  class_name: string | null;
  is_youth: boolean;
  jaar: number;
  podium: Array<{ position: number; user: PodiumUser }>;
  /** Speler(s) met de grootste positieve ratingwinst in het toernooi (ratingprijs); leeg als niemand won */
  ratingprijs: PodiumUser[];
};

/**
 * Ratingprijs: de speler met het grootste positieve ratingverschil (sevilla_rating_change)
 * in het toernooi, zoals in het reglement. Bij gelijkstand delen de spelers de prijs.
 */
const ratingprijsUit = (
  deelnemers: Array<{ sevilla_rating_change: number | null; user: PodiumUser }>,
): PodiumUser[] => {
  const winsten = deelnemers.filter((d) => d.sevilla_rating_change != null && d.sevilla_rating_change > 0);
  if (winsten.length === 0) return [];
  const max = Math.max(...winsten.map((d) => d.sevilla_rating_change!));
  return winsten.filter((d) => d.sevilla_rating_change === max).map((d) => d.user);
};

/**
 * Podium (plaats 1-3) uit de eindstand: de officiële eindrang als iedereen die heeft,
 * anders punten en tie-break; bij volledige gelijkstand delen de spelers de plaats.
 */
const podiumUitStand = (
  deelnemers: Array<{ score: number | null; tie_break: number | null; final_rank: number | null; user: PodiumUser }>,
): Array<{ position: number; user: PodiumUser }> => {
  if (deelnemers.length === 0) return [];
  const officieel = deelnemers.every((d) => d.final_rank != null);
  const rang = (d: (typeof deelnemers)[number]) => {
    if (officieel) return 1 + deelnemers.filter((o) => o.final_rank! < d.final_rank!).length;
    const score = d.score ?? 0;
    return (
      1 +
      deelnemers.filter((o) => {
        const s = o.score ?? 0;
        if (s !== score) return s > score;
        return o.tie_break != null && d.tie_break != null && o.tie_break > d.tie_break;
      }).length
    );
  };
  return deelnemers
    .map((d) => ({ position: rang(d), user: d.user }))
    .filter((d) => d.position <= 3)
    .sort((a, b) => a.position - b.position);
};

/**
 * Podia van alle afgesloten toernooien, per toernooi (en per klasse), voor de erelijsten.
 *
 * Een bij het afsluiten vastgelegd podium gaat voor; anders wordt het podium uit de eindstand
 * berekend, zoals het palmares op de profielen. Samengevoegde klassen ("Vierde en Vijfde
 * Klasse") worden opgesplitst per eigen klasse; voorronde-reeksen (Derde Klasse A/B/C,
 * Heenronde, Terugronde B) krijgen geen podium, de finale telt voor de klasse.
 * De erelijst-Excels blijven de hoofdbron: de frontend vult er enkel ontbrekende jaren,
 * klassen en plaatsen mee aan.
 */
export async function getAllHonors(): Promise<ErelijstPodium[]> {
  try {
    const tournaments = await prisma.tournament.findMany({
      where: { finished: true },
      select: {
        tournament_id: true,
        naam: true,
        class_name: true,
        is_youth: true,
        rounds: { select: { ronde_datum: true }, orderBy: { ronde_datum: 'desc' }, take: 1 },
        honors: {
          select: { position: true, user: { select: { user_id: true, voornaam: true, achternaam: true } } },
          orderBy: { position: 'asc' },
        },
        participations: {
          select: {
            score: true,
            tie_break: true,
            final_rank: true,
            klasse_categorie: true,
            sevilla_rating_change: true,
            user: { select: { user_id: true, voornaam: true, achternaam: true } },
          },
        },
      },
      orderBy: { tournament_id: 'desc' },
    });

    const result: ErelijstPodium[] = [];
    for (const t of tournaments) {
      if (NIET_AFGEWERKT.includes(t.naam.trim().toLowerCase())) continue;
      if (isVoorrondeReeks(t.class_name)) continue;
      const jaar = jaarVanToernooi(t.naam, t.rounds[0]?.ronde_datum);
      if (jaar == null) continue;
      const basis = { tournament_id: t.tournament_id, naam: t.naam, is_youth: t.is_youth, jaar };

      // Samengevoegde klasse met gekende categorieën: één podium per eigen klasse
      const categorieen = [...new Set(t.participations.map((p) => p.klasse_categorie))];
      const gesplitst = categorieen.every((c) => eigenKlasse(t.class_name, c) != null);
      if (gesplitst && t.participations.length > 0) {
        for (const c of categorieen.sort()) {
          const deelnemers = t.participations.filter((p) => p.klasse_categorie === c);
          const podium = podiumUitStand(deelnemers);
          if (podium.length)
            result.push({ ...basis, class_name: eigenKlasse(t.class_name, c), podium, ratingprijs: ratingprijsUit(deelnemers) });
        }
        continue;
      }

      const podium = t.honors.length ? t.honors : podiumUitStand(t.participations);
      if (podium.length)
        result.push({
          ...basis,
          class_name: klasseZonderReeks(t.class_name),
          podium,
          ratingprijs: ratingprijsUit(t.participations),
        });
    }
    return result;
  } catch (error) {
    throw handleDBError(error);
  }
}

export type PlacementCategory = 'herfst' | 'lente' | 'zomer' | 'blitz' | 'jeugd' | 'overige';

export interface Placement {
  tournament_id: number;
  naam: string;
  class_name: string | null;
  /** Jaar uit de toernooinaam (seizoen "Herfstcompetitie 2024-2025" -> 2025, zoals de erelijsten), anders van de laatste ronde */
  jaar: number | null;
  category: PlacementCategory;
  /** Eindrang (1 = winnaar) */
  rank: number;
  /** Gelijk geëindigd met andere spelers zonder beslissende tiebreak */
  shared: boolean;
  players: number;
  /**
   * Reeks die de eindstand van de klasse niet bepaalt (bv. Derde Klasse A/B/C vóór de
   * finale in 2000, Heenronde en Terugronde B in 1982): de top 3 daar krijgt geen medaille.
   */
  voorronde: boolean;
}

/** Klassen opgesplitst in reeksen: enkel de beslissende reeks (Finale, Terugronde A) telt voor de medailles. */
const isVoorrondeReeks = (className: string | null): boolean =>
  !!className && /\bklasse\s+(?:[a-e]|heenronde|terugronde\s+[b-z])$/i.test(className.trim());

/**
 * Samengevoegde klasse ("Vierde en Vijfde Klasse", "Tweede en Derde Klasse"): de klasse
 * waarin een speler met deze Sevilla-categorie eigenlijk speelde (1 = eerste genoemde,
 * 2 = tweede genoemde). Null als de klasse niet samengevoegd is of de categorie ontbreekt.
 */
export const eigenKlasse = (className: string | null, categorie: number | null | undefined): string | null => {
  const m = className?.trim().match(/^(\S+)\s+en\s+(\S+)\s+(klasse)$/i);
  if (!m || (categorie !== 1 && categorie !== 2)) return null;
  return `${categorie === 1 ? m[1] : m[2]} ${m[3]}`;
};

const placementCategory = (naam: string, isYouth: boolean): PlacementCategory => {
  const n = naam.toLowerCase();
  if (isYouth || n.includes('jeugd')) return 'jeugd';
  if (n.includes('herfst')) return 'herfst';
  if (n.includes('lente')) return 'lente';
  if (n.includes('zomer')) return 'zomer';
  if (n.includes('blitz') || n.includes('snelschaak')) return 'blitz';
  return 'overige';
};

/**
 * Eindrang van een speler in elk afgesloten toernooi waaraan hij deelnam (palmares-tabel).
 *
 * Voorkeur: de officiële eindrang (final_rank, vastgelegd bij het afsluiten), dan een
 * vastgelegd podium (erelijst). Anders: 1 + aantal spelers met meer punten (bij gelijke
 * punten de opgeslagen tie-break, als beide die hebben); blijft het gelijk, dan is de
 * plaats gedeeld.
 */
export async function getPlacementsForUser(userId: number): Promise<Placement[]> {
  try {
    const mine = await prisma.participation.findMany({
      where: { user_id: userId, tournament: { finished: true } },
      select: { tournament_id: true },
    });
    const ids = mine.map((p) => p.tournament_id);
    if (ids.length === 0) return [];

    const [tournaments, honors] = await Promise.all([
      prisma.tournament.findMany({
        where: { tournament_id: { in: ids } },
        select: {
          tournament_id: true,
          naam: true,
          class_name: true,
          is_youth: true,
          participations: { select: { user_id: true, score: true, tie_break: true, final_rank: true, klasse_categorie: true } },
          rounds: { select: { ronde_datum: true }, orderBy: { ronde_datum: 'desc' }, take: 1 },
        },
      }),
      prisma.tournamentHonor.findMany({
        where: { tournament_id: { in: ids }, user_id: userId },
        select: { tournament_id: true, position: true },
      }),
    ]);
    const honorBy = new Map(honors.map((h) => [h.tournament_id, h.position]));

    return tournaments.map((t) => {
      const me = t.participations.find((p) => p.user_id === userId)!;
      // Samengevoegde klasse: rangschikken binnen de eigen klasse, de spelers van de
      // andere klasse weggedacht (bv. 2025: Vierde en Vijfde Klasse samen gespeeld)
      const klasse = eigenKlasse(t.class_name, me.klasse_categorie);
      const pool = klasse
        ? t.participations.filter((p) => p.klasse_categorie === me.klasse_categorie)
        : t.participations;
      const myScore = me.score ?? 0;
      let better = 0;
      let tied = 0;
      for (const p of pool) {
        if (p.user_id === userId) continue;
        const s = p.score ?? 0;
        if (s > myScore) better++;
        else if (s === myScore) {
          if (p.tie_break != null && me.tie_break != null && p.tie_break !== me.tie_break) {
            if (p.tie_break > me.tie_break) better++;
          } else {
            tied++;
          }
        }
      }
      // Een vastgelegd podium geldt voor de samengevoegde klasse als geheel
      const honor = klasse ? undefined : honorBy.get(t.tournament_id);
      // Officiële eindrang (bij het afsluiten vastgelegd) gaat voor; binnen een
      // samengevoegde klasse telt enkel wie in dezelfde klasse vóór de speler eindigde
      const official =
        me.final_rank == null
          ? null
          : klasse
            ? pool.every((p) => p.final_rank != null)
              ? 1 + pool.filter((p) => p.final_rank! < me.final_rank!).length
              : null
            : me.final_rank;
      // Seizoenen ("Herfstcompetitie 2024-2025") tellen voor het eindjaar, zoals in de erelijsten
      const yearInName = t.naam.match(/(19|20)\d{2}/g)?.at(-1);
      const lastRound = t.rounds[0]?.ronde_datum;
      return {
        tournament_id: t.tournament_id,
        naam: t.naam,
        class_name: klasse ?? t.class_name,
        jaar: yearInName ? Number(yearInName) : lastRound ? lastRound.getFullYear() : null,
        category: placementCategory(t.naam, t.is_youth),
        rank: official ?? honor ?? better + 1,
        shared: official != null || honor != null ? false : tied > 0,
        players: pool.length,
        voorronde: isVoorrondeReeks(t.class_name),
      };
    });
  } catch (error) {
    throw handleDBError(error);
  }
}
