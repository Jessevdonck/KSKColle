import { prisma } from './data';
import ServiceError from '../core/serviceError';
import handleDBError from './handleDBError';
import { normalizeResultFlat, isDecidedGameWithOpponentResult } from '../core/countsAsSpeeldagPartij';
import { createNotification } from './notificationService';
import { NotificationTypes } from '../types/notification';

/**
 * Partijendatabase: de notatie (PGN) van een gespeelde partij.
 *
 * Toegang is strikt: enkel de twee spelers van de partij (speler1 en speler2) mogen de
 * notatie zien of aanpassen. Ook admins niet. Voor iedereen anders doen we alsof de
 * partij niet bestaat (404), zodat er niets uitlekt over welke partijen een notatie hebben.
 */

/** Uitslag van een partij die echt aan het bord gespeeld is (geen forfait, bye, absentie, uitstel). */
export const isOverTheBoardResult = (result: string | null | undefined): boolean => {
  if (!isDecidedGameWithOpponentResult(result)) return false;
  const flat = normalizeResultFlat(result);
  if (flat.endsWith('FF')) return false; // forfait
  if (flat === '1-0R' || flat === '0-1R') return false; // reglementair (forfait)
  if (flat.startsWith('0-0')) return false; // dubbel forfait / scheidsrechterlijk
  return true;
};

/** Is deze gebruiker één van de twee spelers van de partij? */
export const isPlayerOfGame = (
  game: { speler1_id: number; speler2_id: number | null },
  userId: number,
): boolean => Number.isInteger(userId) && userId > 0 && (game.speler1_id === userId || game.speler2_id === userId);

const playerSelect = { select: { user_id: true, voornaam: true, achternaam: true } } as const;

const gameInclude = {
  speler1: playerSelect,
  speler2: playerSelect,
  round: {
    select: {
      ronde_nummer: true,
      ronde_datum: true,
      type: true,
      label: true,
      tournament: { select: { tournament_id: true, naam: true, class_name: true } },
    },
  },
} as const;

const naam = (u: { voornaam: string; achternaam: string } | null) => (u ? `${u.voornaam} ${u.achternaam}` : null);

/**
 * Haalt de partij op en controleert dat de gebruiker erin speelde.
 * Niet gevonden en geen toegang geven bewust dezelfde fout.
 */
const getGameForPlayer = async (gameId: number, userId: number) => {
  const game = await prisma.game.findUnique({
    where: { game_id: gameId },
    include: {
      ...gameInclude,
      partijNotatie: {
        include: { updatedBy: { select: { user_id: true, voornaam: true, achternaam: true } } },
      },
    },
  });

  if (!game || !isPlayerOfGame(game, userId)) {
    throw ServiceError.notFound('Partij niet gevonden');
  }
  return game;
};

type GameRow = Awaited<ReturnType<typeof getGameForPlayer>>;

const toDetailDto = (game: GameRow) => ({
  game_id: game.game_id,
  result: game.result,
  datum: game.uitgestelde_datum ?? game.round.ronde_datum,
  wit: { user_id: game.speler1.user_id, naam: naam(game.speler1) },
  zwart: game.speler2 ? { user_id: game.speler2.user_id, naam: naam(game.speler2) } : null,
  toernooi: game.round.tournament,
  ronde: { nummer: game.round.ronde_nummer, type: game.round.type, label: game.round.label },
  pgn: game.partijNotatie?.pgn ?? null,
  updated_at: game.partijNotatie?.updated_at ?? null,
  updated_by: game.partijNotatie?.updatedBy
    ? { user_id: game.partijNotatie.updatedBy.user_id, naam: naam(game.partijNotatie.updatedBy) }
    : null,
});

/** Alle aan het bord gespeelde partijen van deze gebruiker, nieuwste eerst. Zonder de PGN zelf. */
export const getMijnPartijen = async (userId: number) => {
  try {
    const games = await prisma.game.findMany({
      where: {
        OR: [{ speler1_id: userId }, { speler2_id: userId }],
        speler2_id: { not: null },
      },
      include: {
        ...gameInclude,
        partijNotatie: { select: { updated_at: true } },
      },
    });

    const gespeeld = games.filter((g) => isOverTheBoardResult(g.result));

    // Een uitgestelde partij staat er twee keer in: als inhaalpartij (echte speeldatum) en,
    // na de Sevilla-sync, ook in de gewone ronde. Toon ze één keer: de rij met notatie
    // (anders de gewone ronde), met de speeldatum van de inhaalpartij.
    // Zelfde toernooi, zelfde kleuren én zelfde uitslag: zo blijven echte heen- en
    // terugpartijen (bv. blitz met dubbele ronde) gewoon apart staan.
    const paar = (g: (typeof gespeeld)[number]) =>
      `${g.round.tournament.tournament_id}:${g.speler1_id}-${g.speler2_id}:${normalizeResultFlat(g.result)}`;
    const regulierPerPaar = new Map<string, (typeof gespeeld)[number]>();
    for (const g of gespeeld) if (g.round.type === 'REGULAR') regulierPerPaar.set(paar(g), g);

    const datumOverride = new Map<number, Date>();
    const verborgen = new Set<number>();
    for (const g of gespeeld) {
      if (g.round.type !== 'MAKEUP') continue;
      const regulier = regulierPerPaar.get(paar(g));
      if (!regulier) continue;
      const inhaalDatum = g.uitgestelde_datum ?? g.round.ronde_datum;
      if (g.partijNotatie && !regulier.partijNotatie) {
        verborgen.add(regulier.game_id);
      } else {
        verborgen.add(g.game_id);
        datumOverride.set(regulier.game_id, inhaalDatum);
      }
    }

    return gespeeld
      .filter((g) => !verborgen.has(g.game_id))
      .map((g) => ({
        game_id: g.game_id,
        result: g.result,
        datum: datumOverride.get(g.game_id) ?? g.uitgestelde_datum ?? g.round.ronde_datum,
        wit: { user_id: g.speler1.user_id, naam: naam(g.speler1) },
        zwart: g.speler2 ? { user_id: g.speler2.user_id, naam: naam(g.speler2) } : null,
        toernooi: g.round.tournament,
        ronde: { nummer: g.round.ronde_nummer, type: g.round.type, label: g.round.label },
        heeft_notatie: !!g.partijNotatie,
        updated_at: g.partijNotatie?.updated_at ?? null,
      }))
      .sort((a, b) => new Date(b.datum).getTime() - new Date(a.datum).getTime() || b.game_id - a.game_id);
  } catch (error) {
    throw handleDBError(error);
  }
};

/**
 * Openingsverkenner: alle ingevoerde partijen van deze gebruiker, mét de PGN.
 * Enkel partijen waarin de gebruiker zelf speelde, dus dezelfde toegang als bij één partij.
 * De zetten worden in de browser verwerkt.
 */
export const getVerkennerPartijen = async (userId: number) => {
  try {
    const games = await prisma.game.findMany({
      where: {
        OR: [{ speler1_id: userId }, { speler2_id: userId }],
        speler2_id: { not: null },
        partijNotatie: { isNot: null },
      },
      include: {
        ...gameInclude,
        partijNotatie: { select: { pgn: true } },
      },
    });

    return games
      .filter((g) => isOverTheBoardResult(g.result) && g.partijNotatie)
      .map((g) => ({
        game_id: g.game_id,
        result: g.result,
        datum: g.uitgestelde_datum ?? g.round.ronde_datum,
        wit: { user_id: g.speler1.user_id, naam: naam(g.speler1) },
        zwart: g.speler2 ? { user_id: g.speler2.user_id, naam: naam(g.speler2) } : null,
        toernooi: g.round.tournament,
        ronde: { nummer: g.round.ronde_nummer, type: g.round.type, label: g.round.label },
        pgn: g.partijNotatie!.pgn,
      }))
      .sort((a, b) => new Date(b.datum).getTime() - new Date(a.datum).getTime() || b.game_id - a.game_id);
  } catch (error) {
    throw handleDBError(error);
  }
};

/**
 * Eerste keer dat een notatie bewaard wordt: de tegenstander krijgt een notificatie op de
 * website met een link naar de partij. Latere aanpassingen geven geen nieuwe melding.
 * Een fout hier mag het bewaren niet tegenhouden.
 */
const meldImportAanTegenstander = async (game: GameRow, userId: number) => {
  const importeur = game.speler1_id === userId ? game.speler1 : game.speler2;
  const tegenstanderId = game.speler1_id === userId ? game.speler2_id : game.speler1_id;
  if (!tegenstanderId || tegenstanderId === userId) return;

  const { tournament, ronde_nummer, type, label } = game.round;
  const ronde = type === 'REGULAR' ? `ronde ${ronde_nummer}` : label || 'inhaalronde';
  try {
    await createNotification({
      user_id: tegenstanderId,
      type: NotificationTypes.PARTIJ_GEIMPORTEERD,
      title: 'Partij toegevoegd aan de partijendatabase',
      message: `${naam(importeur) ?? 'Je tegenstander'} heeft jullie partij uit ${tournament.naam} (${ronde}) geïmporteerd. Ze is enkel zichtbaar voor jullie twee.`,
      link: `/partijen/${game.game_id}`,
    });
  } catch (error) {
    console.error('Failed to create partij import notification:', error);
  }
};

export const getPartij = async (gameId: number, userId: number) => {
  try {
    return toDetailDto(await getGameForPlayer(gameId, userId));
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw handleDBError(error);
  }
};

/**
 * Notatie opslaan. `expectedUpdatedAt` is het tijdstip van de versie die de speler
 * bewerkte (null als er nog geen notatie was): heeft de tegenstander intussen opgeslagen,
 * dan weigeren we (409) in plaats van zijn wijzigingen stil te overschrijven.
 */
export const savePartij = async (
  gameId: number,
  userId: number,
  pgn: string,
  expectedUpdatedAt: string | Date | null | undefined,
) => {
  try {
    const game = await getGameForPlayer(gameId, userId);
    if (!isOverTheBoardResult(game.result)) {
      throw ServiceError.validationFailed('Enkel van gespeelde partijen kan je de notatie bewaren');
    }

    if (expectedUpdatedAt !== undefined) {
      const current = game.partijNotatie?.updated_at?.toISOString() ?? null;
      const expected = expectedUpdatedAt ? new Date(expectedUpdatedAt).toISOString() : null;
      if (current !== expected) {
        throw ServiceError.conflict(
          'Je tegenstander heeft de partij intussen aangepast. Herlaad de pagina om de nieuwste versie te zien.',
        );
      }
    }

    const eersteImport = !game.partijNotatie;

    await prisma.gamePgn.upsert({
      where: { game_id: gameId },
      create: { game_id: gameId, pgn, updated_by_id: userId },
      update: { pgn, updated_by_id: userId },
    });

    if (eersteImport) await meldImportAanTegenstander(game, userId);

    return toDetailDto(await getGameForPlayer(gameId, userId));
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw handleDBError(error);
  }
};

/**
 * De Sevilla-import verwijdert bij een herimport de partijen van een ronde en maakt ze
 * opnieuw aan (nieuwe game_id). Zonder dit zouden de notaties via de cascade verdwijnen.
 * Daarom: vóór het verwijderen de notaties bewaren, en ze daarna terug koppelen aan de
 * nieuwe partij met dezelfde twee spelers in dezelfde ronde.
 */
export type NotatieSnapshot = {
  speler1_id: number;
  speler2_id: number | null;
  pgn: string;
  updated_at: Date;
  updated_by_id: number | null;
};

export const snapshotNotatiesVanRonde = async (roundId: number, onlyNotPostponed = true): Promise<NotatieSnapshot[]> => {
  const rows = await prisma.gamePgn.findMany({
    where: { game: { round_id: roundId, ...(onlyNotPostponed ? { uitgestelde_datum: null } : {}) } },
    include: { game: { select: { speler1_id: true, speler2_id: true } } },
  });
  return rows.map((r) => ({
    speler1_id: r.game.speler1_id,
    speler2_id: r.game.speler2_id,
    pgn: r.pgn,
    updated_at: r.updated_at,
    updated_by_id: r.updated_by_id,
  }));
};

export const herstelNotatiesVanRonde = async (roundId: number, snapshots: NotatieSnapshot[]) => {
  if (snapshots.length === 0) return;
  const games = await prisma.game.findMany({
    where: { round_id: roundId, speler2_id: { not: null }, partijNotatie: null },
    select: { game_id: true, speler1_id: true, speler2_id: true },
  });
  const zelfdePaar = (g: { speler1_id: number; speler2_id: number | null }, s: NotatieSnapshot) =>
    (g.speler1_id === s.speler1_id && g.speler2_id === s.speler2_id) ||
    (g.speler1_id === s.speler2_id && g.speler2_id === s.speler1_id);

  for (const s of snapshots) {
    const game = games.find((g) => zelfdePaar(g, s));
    if (!game) continue;
    // updated_at expliciet meegeven zodat de versiecheck van de spelers niet breekt
    await prisma.$executeRaw`
      INSERT INTO GamePgn (game_id, pgn, updated_at, updated_by_id)
      VALUES (${game.game_id}, ${s.pgn}, ${s.updated_at}, ${s.updated_by_id})
      ON DUPLICATE KEY UPDATE game_id = game_id`;
    games.splice(games.indexOf(game), 1);
  }
};

export const deletePartij = async (gameId: number, userId: number) => {
  try {
    await getGameForPlayer(gameId, userId);
    await prisma.gamePgn.deleteMany({ where: { game_id: gameId } });
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw handleDBError(error);
  }
};
