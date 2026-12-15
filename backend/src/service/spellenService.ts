import { prisma } from "./data/";
import type { Spel, SpelCreateInput, SpelUpdateInput, GameWithRoundAndTournament } from "../types/spel";
import ServiceError from "../core/serviceError";
import handleDBError from "./handleDBError";
import { RoundType } from "@prisma/client";
import { undoAdminPostponeGame } from "./tournamentRoundService";

/** Eerste maand van de ELIO-historiek; oudere partijen krijgen geen rating op het profiel. */
const ELIO_START_PERIOD = '2014-01';

/** Toon inhaaldag (MAKEUP) i.p.v. reguliere ronde zolang de partij nog echt uitgesteld is. */
function shouldUseMakeupRoundForDisplay(
  original: { result: string | null; uitgestelde_datum: Date | null },
): boolean {
  const r = (original.result ?? "").trim().toLowerCase();
  if (r === "uitgesteld") return true;
  if (original.uitgestelde_datum != null) return true;
  return false;
}

export const getAllSpellen = async (): Promise<Spel[]> => {
  try {
    const games = await prisma.game.findMany({
      include: {
        round: {
          include: {
            tournament: true,
          },
        },
        speler1: true,
        speler2: true,
      },
    });

    return games as Spel[];
  } catch (error) {
    throw handleDBError(error);
  }
};

export const getSpelById = async (game_id: number) => {
  try {
    const game = await prisma.game.findUnique({
      where: {
        game_id,
      },
      include: {
        round: {
          include: {
            tournament: true,
          },
        },
        speler1: true,
        speler2: true,
      },
    });

    if (!game) {
      throw ServiceError.notFound('No game with this id exists');
    }

    return game as any;
  } catch (error) {
    throw handleDBError(error);
  }
};

/**
 * Afwezigheden van een speler (rij zonder tegenstander met "ABS-…" of "0-0") in gewone
 * rondes. Byes vallen erbuiten. Gebruikt voor de vorm in het detailvenster van een partij.
 */
export const getAbsencesByPlayerId = async (playerId: number) => {
  try {
    const rows = await prisma.game.findMany({
      where: {
        speler1_id: playerId,
        speler2_id: null,
        OR: [{ result: { startsWith: 'ABS' } }, { result: '0-0' }],
        round: { type: 'REGULAR' },
      },
      select: {
        game_id: true,
        round_id: true,
        speler1_id: true,
        speler2_id: true,
        result: true,
        round: {
          select: {
            round_id: true,
            tournament_id: true,
            ronde_nummer: true,
            ronde_datum: true,
            type: true,
            tournament: { select: { tournament_id: true, naam: true, class_name: true } },
          },
        },
      },
    });
    return rows;
  } catch (error) {
    throw handleDBError(error);
  }
};

export const getSpellenByPlayerId = async (playerId: number): Promise<GameWithRoundAndTournament[]> => {
  try {
    const games = await prisma.game.findMany({
      where: {
        OR: [
          { speler1_id: playerId },
          { speler2_id: playerId },
        ],
        speler2_id: { not: null }, // geen BYE-games
        round: {
          type: 'REGULAR',
          OR: [
            { label: null },
            { label: '' },
          ],
        },
      },
      distinct: ['game_id'], // voorkomt dubbele resultaten
      include: {
        round: {
          include: {
            tournament: true,
          },
        },
        speler1: true,
        speler2: true,
      },
    });

    const tournamentIds = [...new Set(games.map((g) => g.round.tournament_id))];
    const participations = await prisma.participation.findMany({
      where: {
        user_id: playerId,
        tournament_id: { in: tournamentIds },
        sevilla_rating_change: { not: null },
      },
      select: { tournament_id: true, sevilla_rating_change: true },
    });
    const ratingChangeByTournament = new Map(
      participations.map((p) => [p.tournament_id, p.sevilla_rating_change as number])
    );

    // Rating van beide spelers bij de start van elk toernooi (Sevilla), voor
    // prestatierating en "beste overwinning" op het profiel.
    const playerIdsInGames = [...new Set(games.flatMap((g) => [g.speler1_id, g.speler2_id]).filter((id): id is number => id != null))];
    const startRatings = await prisma.participation.findMany({
      where: {
        tournament_id: { in: tournamentIds },
        user_id: { in: playerIdsInGames },
        sevilla_initial_rating: { not: null },
      },
      select: { tournament_id: true, user_id: true, sevilla_initial_rating: true },
    });
    const startRating = new Map(
      startRatings.map((p) => [`${p.tournament_id}:${p.user_id}`, p.sevilla_initial_rating as number])
    );
    // Zonder Sevilla-rating: het laatste ELIO-punt op of vóór de maand van de partij.
    const eloHistory = await prisma.eloHistory.findMany({
      where: { user_id: { in: playerIdsInGames }, rating: { gt: 0 } },
      select: { user_id: true, period: true, rating: true },
      orderBy: { period: 'asc' },
    });
    const historyByUser = new Map<number, Array<{ period: string; rating: number }>>();
    for (const h of eloHistory) {
      const list = historyByUser.get(h.user_id) ?? [];
      list.push(h);
      historyByUser.set(h.user_id, list);
    }
    /**
     * Rating van een speler op het moment van de partij. Partijen van vóór de start
     * van de ELIO (2014) krijgen geen rating: de huidige rating zou daar misleiden
     * (bv. een sterke speler die toen nog jeugdspeler was).
     */
    const ratingAtTime = (
      tournamentId: number,
      userId: number | null,
      current: number | null | undefined,
      date: Date | null | undefined,
    ): number | null => {
      if (userId == null || !date) return null;
      const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (period < ELIO_START_PERIOD) return null;
      const sevilla = startRating.get(`${tournamentId}:${userId}`);
      if (sevilla) return sevilla;
      const history = historyByUser.get(userId) ?? [];
      let atTime: number | null = null;
      for (const h of history) {
        if (h.period > period) break;
        atTime = h.rating;
      }
      if (atTime) return atTime;
      // Geen ELIO-punt vóór de partij: de huidige rating enkel voor spelers zonder
      // enige historiek (nieuwe leden); wie pas later een rating kreeg, blijft leeg.
      if (history.length > 0) return null;
      return current && current > 0 ? current : null;
    };

    const gameIds = games.map((g) => g.game_id);
    const makeupGames =
      gameIds.length === 0
        ? []
        : await prisma.game.findMany({
            where: {
              original_game_id: { in: gameIds },
              round: { type: RoundType.MAKEUP },
            },
            include: {
              round: { include: { tournament: true } },
            },
            orderBy: { game_id: "desc" },
          });

    const makeupByOriginalId = new Map<number, (typeof makeupGames)[number]>();
    for (const mg of makeupGames) {
      if (mg.original_game_id == null) continue;
      if (!makeupByOriginalId.has(mg.original_game_id)) {
        makeupByOriginalId.set(mg.original_game_id, mg);
      }
    }

    // Inhaalpartijen waarvan original_game_id niet (meer) naar een bestaande partij wijst
    // (bv. na een Sevilla-import): koppelen via hetzelfde spelerspaar in hetzelfde toernooi.
    // Inhaaldag na ronde R heeft ronde_nummer 1000 + R: eerst de laatste ronde ≤ R, anders
    // de eerste latere ronde (vooruit gespeelde partij).
    const makeupByPair =
      tournamentIds.length === 0
        ? []
        : await prisma.game.findMany({
            where: {
              OR: [{ speler1_id: playerId }, { speler2_id: playerId }],
              speler2_id: { not: null },
              round: { type: RoundType.MAKEUP, tournament_id: { in: tournamentIds } },
            },
            include: { round: { include: { tournament: true } } },
            orderBy: { game_id: "asc" },
          });
    const gameIdSet = new Set(gameIds);
    const pairKey = (a: number | null, b: number | null) =>
      `${Math.min(a ?? 0, b ?? 0)}-${Math.max(a ?? 0, b ?? 0)}`;
    /** Gespeeld op de inhaaldag: reguliere game_id -> inhaalpartij */
    const playedOnMakeupDay = new Map<number, (typeof makeupByPair)[number]>();
    for (const mg of makeupByPair) {
      if (mg.original_game_id != null && gameIdSet.has(mg.original_game_id)) {
        playedOnMakeupDay.set(mg.original_game_id, mg);
        continue;
      }
      const after = mg.round.ronde_nummer > 1000 ? mg.round.ronde_nummer - 1000 : Infinity;
      const samePair = games.filter(
        (g) =>
          g.round.tournament_id === mg.round.tournament_id &&
          pairKey(g.speler1_id, g.speler2_id) === pairKey(mg.speler1_id, mg.speler2_id) &&
          !playedOnMakeupDay.has(g.game_id),
      );
      const before = samePair
        .filter((g) => g.round.ronde_nummer <= after)
        .sort((a, b) => b.round.ronde_nummer - a.round.ronde_nummer)[0];
      const later = samePair
        .filter((g) => g.round.ronde_nummer > after)
        .sort((a, b) => a.round.ronde_nummer - b.round.ronde_nummer)[0];
      const original = before ?? later;
      if (original) playedOnMakeupDay.set(original.game_id, mg);
    }

    return games.map((game): GameWithRoundAndTournament => {
      const makeup = makeupByOriginalId.get(game.game_id);
      const useMakeup = makeup && shouldUseMakeupRoundForDisplay(game);
      const tournamentDto = {
        tournament_id: game.round.tournament.tournament_id,
        naam: game.round.tournament.naam,
        rondes: game.round.tournament.rondes,
        class_name: game.round.tournament.class_name ?? null,
        finished: game.round.tournament.finished,
        is_youth: game.round.tournament.is_youth,
      };

      // Ingehaalde partij: één partij (ronde zoals gepland), met de datum van de inhaaldag
      const ingehaald = playedOnMakeupDay.get(game.game_id);
      const roundDto = useMakeup && makeup
        ? {
            round_id: makeup.round.round_id,
            tournament_id: game.round.tournament_id,
            ronde_nummer: makeup.round.ronde_nummer,
            ronde_datum: makeup.round.ronde_datum,
            startuur: makeup.round.startuur,
            type: "MAKEUP" as const,
            label: makeup.round.label ?? null,
            tournament: tournamentDto,
          }
        : {
            round_id: game.round.round_id,
            tournament_id: game.round.tournament_id,
            ronde_nummer: game.round.ronde_nummer,
            ronde_datum: ingehaald?.round.ronde_datum ?? game.round.ronde_datum,
            startuur: ingehaald?.round.startuur ?? game.round.startuur,
            type: "REGULAR" as const,
            label: game.round.label ?? null,
            tournament: tournamentDto,
          };

      return {
        game_id: game.game_id,
        round_id: game.round_id,
        speler1_id: game.speler1_id,
        speler2_id: game.speler2_id,
        winnaar_id: game.winnaar_id,
        result: game.result as any,
        uitgestelde_datum: game.uitgestelde_datum,
        speler1_naam: `${game.speler1.voornaam} ${game.speler1.achternaam}`,
        speler2_naam: game.speler2 ? `${game.speler2.voornaam} ${game.speler2.achternaam}` : null,
        speler1_rating: game.speler1.schaakrating_elo ?? null,
        speler2_rating: game.speler2?.schaakrating_elo ?? null,
        speler1_rating_at_time: ratingAtTime(game.round.tournament_id, game.speler1_id, game.speler1.schaakrating_elo, game.round.ronde_datum),
        speler2_rating_at_time: ratingAtTime(game.round.tournament_id, game.speler2_id, game.speler2?.schaakrating_elo, game.round.ronde_datum),
        board_position: game.board_position ?? null,
        rating_change_in_tournament: ratingChangeByTournament.get(game.round.tournament_id) ?? null,
        round: roundDto,
      };
    });
  } catch (error) {
    throw handleDBError(error);
  }
};


export const getSpellenByTournamentId = async (tournament_id: number): Promise<Spel[]> => {
  try {
    const games = await prisma.game.findMany({
      where: {
        round: {
          tournament_id,
        },
      },
      include: {
        round: {
          include: {
            tournament: true,
          },
        },
        speler1: true,
        speler2: true,
      },
    });

    return games as Spel[];
  } catch (error) {
    throw handleDBError(error);
  }
};

export const createSpel = async (spel: SpelCreateInput) => {
  try {
    const game = await prisma.game.create({
      data: spel,
      include: {
        round: {
          include: {
            tournament: true,
          },
        },
        speler1: true,
        speler2: true,
      },
    });

    return game as any;
  } catch (error) {
    throw handleDBError(error);
  }
};

export const updateSpel = async (game_id: number, data: SpelUpdateInput) => {
  try {
    const updatedGame = await prisma.game.update({
      where: {
        game_id,
      },
      data,
      include: {
        round: {
          include: {
            tournament: true,
          },
        },
        speler1: true,
        speler2: true,
      },
    });
    return updatedGame as any;
  } catch (error) {
    throw handleDBError(error);
  }
};

export const removeSpel = async (game_id: number): Promise<void> => {
  try {
    const game = await prisma.game.findUnique({
      where: { game_id },
      include: { round: true },
    });

    if (!game) {
      throw ServiceError.notFound("No game with this id exists");
    }

    // Inhaalpartij met koppeling: eerst originele ronde terugzetten (zelfde logica als admin-undo)
    if (game.round.type === RoundType.MAKEUP && game.original_game_id != null) {
      await undoAdminPostponeGame(game.original_game_id, game_id);
      return;
    }

    await prisma.game.delete({
      where: { game_id },
    });
  } catch (error) {
    throw handleDBError(error);
  }
};