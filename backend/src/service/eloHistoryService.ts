import { prisma } from "./data";
import handleDBError from "./handleDBError";
import { countsForElio } from "../core/ratedCompetitions";

/** Historische ELIO-rating van een speler, chronologisch (oudste periode eerst). */
export async function getEloHistoryForUser(userId: number) {
  try {
    const rows = await prisma.eloHistory.findMany({
      where: { user_id: userId },
      select: {
        period: true,
        rating: true,
      },
      orderBy: { period: "asc" },
    });
    return rows;
  } catch (error) {
    throw handleDBError(error);
  }
}

/** "YYYY-MM" in Belgische tijd (speeldagen staan op Belgische middernacht = UTC de dag ervoor). */
const brusselsMonth = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit" }).format(d);

/**
 * Bijdragen aan de ELIO per toernooi: de ratingwijziging (Sevilla) van elke herfst- of
 * lentecompetitie waaraan de speler deelnam, met de maand van de laatste speeldag. De
 * profielgrafiek toont die bij het verwerkingsmoment waarop ze vallen.
 */
export async function getEloContributionsForUser(userId: number) {
  try {
    const rows = await prisma.participation.findMany({
      where: { user_id: userId, sevilla_rating_change: { not: null }, tournament: { rating_enabled: true } },
      select: {
        sevilla_rating_change: true,
        tournament: {
          select: {
            tournament_id: true,
            naam: true,
            class_name: true,
            rounds: { orderBy: { ronde_datum: "desc" }, take: 1, select: { ronde_datum: true } },
          },
        },
      },
    });
    return rows
      .filter((r) => countsForElio(r.tournament.naam, r.tournament.class_name))
      .flatMap((r) => {
        const last = r.tournament.rounds[0]?.ronde_datum;
        if (!last) return [];
        return [{
          tournament_id: r.tournament.tournament_id,
          naam: r.tournament.naam,
          class_name: r.tournament.class_name,
          period: brusselsMonth(last),
          rating_change: r.sevilla_rating_change as number,
        }];
      })
      .sort((a, b) => a.period.localeCompare(b.period));
  } catch (error) {
    throw handleDBError(error);
  }
}
