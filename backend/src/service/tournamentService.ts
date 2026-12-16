import { countsForBlitz, countsForElio } from '../core/ratedCompetitions';
import { recalculateBlitzRatings } from './blitzRatingService';
import { invalidatePublicUsersCache } from '../core/shortLivedCache';
import { getLogger } from '../core/logging';
import { prisma } from "./data";
import { Prisma } from "@prisma/client";
import type { Tournament, TournamentUpdateInput } from "../types/tournament";
import type { Participation } from "../types/participation";
import ServiceError from "../core/serviceError";
import handleDBError from "./handleDBError";
import { withInitialRating } from "./initialRatings";
import { saveTournamentPodium } from "./honorService";
import { currentPeriod } from "../core/period";

export const getAllTournaments = async (
  active?: boolean,   // undefined | true | false
  is_youth?: boolean  // undefined | true | false
): Promise<Tournament[]> => {
  try {
    const where: Prisma.TournamentWhereInput = {};

    // If filtering for active tournaments, we need special logic for herfstcompetitie and lentecompetitie
    if (typeof active === 'boolean' && active === true) {
      // First, get only minimal data (name, id, last round date) to find the latest herfst/lente
      // This avoids loading all games and user data unnecessarily
      const allTournaments = await prisma.tournament.findMany({
        where: typeof is_youth === 'boolean' ? { is_youth } : {},
        select: {
          tournament_id: true,
          naam: true,
          is_youth: true,
          rounds: {
            select: {
              ronde_datum: true,
            },
            orderBy: {
              ronde_datum: 'desc'
            },
            take: 1, // Only need the last round date
          },
        },
        orderBy: {
          tournament_id: 'desc'
        }
      });

      // Find the latest herfstcompetitie and lentecompetitie tournaments
      // Use the last round date to determine which is the newest
      type TournamentWithRelations = typeof allTournaments[0];
      let latestHerfst: TournamentWithRelations | null = null;
      let latestLente: TournamentWithRelations | null = null;
      let latestZomer: TournamentWithRelations | null = null;
      let latestHerfstDate: Date | null = null;
      let latestLenteDate: Date | null = null;
      let latestZomerDate: Date | null = null;

      for (const tournament of allTournaments) {
        const name = tournament.naam.toLowerCase();
        const isHerfst = name.includes('herfst') || name.includes('herfstcompetitie');
        const isLente = name.includes('lente') || name.includes('lentecompetitie');
        const isZomer = name.includes('zomer');

        // Get the last round date for this tournament
        const lastRoundDate = tournament.rounds && tournament.rounds.length > 0 && tournament.rounds[0]
          ? tournament.rounds[0].ronde_datum
          : null;

        if (isHerfst) {
          if (!latestHerfst || (lastRoundDate && latestHerfstDate && lastRoundDate > latestHerfstDate)) {
            latestHerfst = tournament;
            latestHerfstDate = lastRoundDate;
          } else if (!latestHerfstDate && lastRoundDate) {
            // If we don't have a date yet, use this one
            latestHerfst = tournament;
            latestHerfstDate = lastRoundDate;
          } else if (!latestHerfstDate && !lastRoundDate && tournament.tournament_id > (latestHerfst?.tournament_id || 0)) {
            // Fallback to tournament_id if no dates available
            latestHerfst = tournament;
          }
        }

        if (isLente) {
          if (!latestLente || (lastRoundDate && latestLenteDate && lastRoundDate > latestLenteDate)) {
            latestLente = tournament;
            latestLenteDate = lastRoundDate;
          } else if (!latestLenteDate && lastRoundDate) {
            // If we don't have a date yet, use this one
            latestLente = tournament;
            latestLenteDate = lastRoundDate;
          } else if (!latestLenteDate && !lastRoundDate && tournament.tournament_id > (latestLente?.tournament_id || 0)) {
            // Fallback to tournament_id if no dates available
            latestLente = tournament;
          }
        }

        if (isZomer) {
          if (!latestZomer || (lastRoundDate && latestZomerDate && lastRoundDate > latestZomerDate)) {
            latestZomer = tournament;
            latestZomerDate = lastRoundDate;
          } else if (!latestZomerDate && lastRoundDate) {
            // If we don't have a date yet, use this one
            latestZomer = tournament;
            latestZomerDate = lastRoundDate;
          } else if (!latestZomerDate && !lastRoundDate && tournament.tournament_id > (latestZomer?.tournament_id || 0)) {
            // Fallback to tournament_id if no dates available
            latestZomer = tournament;
          }
        }
      }

      // Get active tournaments (finished = false)
      where.finished = false;
      if (typeof is_youth === 'boolean') {
        where.is_youth = is_youth;
      }

      // For admin list, we only need basic info, not all games and full user data
      // This significantly reduces memory usage and response time
      const activeTournaments = await prisma.tournament.findMany({
        where,
        select: {
          tournament_id: true,
          naam: true,
          rondes: true,
          type: true,
          rating_enabled: true,
          finished: true,
          is_youth: true,
          class_name: true,
          megaschaak_enabled: true,
          megaschaak_deadline: true,
          megaschaak_config: true,
          participations: {
            select: {
              user_id: true,
              score: true,
              user: {
                select: {
                  user_id: true,
                  voornaam: true,
                  achternaam: true,
                }
              }
            }
          },
          rounds: {
            select: {
              round_id: true,
              ronde_nummer: true,
              ronde_datum: true,
              type: true,
              label: true,
              _count: {
                select: {
                  games: true
                }
              }
            },
            orderBy: {
              ronde_datum: 'desc'
            }
          },
        },
      });

      // Check if there's a newer herfstcompetitie or lentecompetitie in active tournaments
      // Compare by last round date, or tournament_id if no dates available
      const hasNewerHerfst = activeTournaments.some(t => {
        const name = t.naam.toLowerCase();
        if (!(name.includes('herfst') || name.includes('herfstcompetitie'))) return false;
        if (!latestHerfst) return false;
        
        const tLastRoundDate = t.rounds && t.rounds.length > 0 && t.rounds[0] ? t.rounds[0].ronde_datum : null;
        if (tLastRoundDate && latestHerfstDate) {
          return tLastRoundDate > latestHerfstDate;
        }
        // Fallback to tournament_id comparison
        return t.tournament_id > latestHerfst.tournament_id;
      });

      const hasNewerLente = activeTournaments.some(t => {
        const name = t.naam.toLowerCase();
        if (!(name.includes('lente') || name.includes('lentecompetitie'))) return false;
        if (!latestLente) return false;

        const tLastRoundDate = t.rounds && t.rounds.length > 0 && t.rounds[0] ? t.rounds[0].ronde_datum : null;
        if (tLastRoundDate && latestLenteDate) {
          return tLastRoundDate > latestLenteDate;
        }
        // Fallback to tournament_id comparison
        return t.tournament_id > latestLente.tournament_id;
      });

      const hasNewerZomer = activeTournaments.some(t => {
        const name = t.naam.toLowerCase();
        if (!name.includes('zomer')) return false;
        if (!latestZomer) return false;

        const tLastRoundDate = t.rounds && t.rounds.length > 0 && t.rounds[0] ? t.rounds[0].ronde_datum : null;
        if (tLastRoundDate && latestZomerDate) {
          return tLastRoundDate > latestZomerDate;
        }
        // Fallback to tournament_id comparison
        return t.tournament_id > latestZomer.tournament_id;
      });

      // Add latest herfstcompetitie if no newer one exists and it's not already in the list
      const resultTournaments: typeof activeTournaments = [...activeTournaments];
      if (latestHerfst && !hasNewerHerfst && !resultTournaments.find(t => t.tournament_id === latestHerfst!.tournament_id)) {
        // Check is_youth filter
        if (typeof is_youth === 'boolean' ? latestHerfst.is_youth === is_youth : true) {
          // Ensure latestHerfst has the same structure as activeTournaments (minimal data)
          const herfstWithRounds = await prisma.tournament.findUnique({
            where: { tournament_id: latestHerfst.tournament_id },
            select: {
              tournament_id: true,
              naam: true,
              rondes: true,
              type: true,
              rating_enabled: true,
              finished: true,
              is_youth: true,
              class_name: true,
              megaschaak_enabled: true,
              megaschaak_deadline: true,
              megaschaak_config: true,
              participations: {
                select: {
                  user_id: true,
                  score: true,
                  user: {
                    select: {
                      user_id: true,
                      voornaam: true,
                      achternaam: true,
                    }
                  }
                }
              },
              rounds: {
                select: {
                  round_id: true,
                  ronde_nummer: true,
                  ronde_datum: true,
                  type: true,
                  label: true,
                  _count: {
                    select: {
                      games: true
                    }
                  }
                },
                orderBy: {
                  ronde_datum: 'desc'
                }
              },
            },
          });
          if (herfstWithRounds) {
            resultTournaments.push(herfstWithRounds);
          }
        }
      }

      if (latestLente && !hasNewerLente && !resultTournaments.find(t => t.tournament_id === latestLente!.tournament_id)) {
        // Check is_youth filter
        if (typeof is_youth === 'boolean' ? latestLente.is_youth === is_youth : true) {
          // Ensure latestLente has the same structure as activeTournaments (minimal data)
          const lenteWithRounds = await prisma.tournament.findUnique({
            where: { tournament_id: latestLente.tournament_id },
            select: {
              tournament_id: true,
              naam: true,
              rondes: true,
              type: true,
              rating_enabled: true,
              finished: true,
              is_youth: true,
              class_name: true,
              megaschaak_enabled: true,
              megaschaak_deadline: true,
              megaschaak_config: true,
              participations: {
                select: {
                  user_id: true,
                  score: true,
                  user: {
                    select: {
                      user_id: true,
                      voornaam: true,
                      achternaam: true,
                    }
                  }
                }
              },
              rounds: {
                select: {
                  round_id: true,
                  ronde_nummer: true,
                  ronde_datum: true,
                  type: true,
                  label: true,
                  _count: {
                    select: {
                      games: true
                    }
                  }
                },
                orderBy: {
                  ronde_datum: 'desc'
                }
              },
            },
          });
          if (lenteWithRounds) {
            resultTournaments.push(lenteWithRounds);
          }
        }
      }

      if (latestZomer && !hasNewerZomer && !resultTournaments.find(t => t.tournament_id === latestZomer!.tournament_id)) {
        // Check is_youth filter
        if (typeof is_youth === 'boolean' ? latestZomer.is_youth === is_youth : true) {
          // Ensure latestZomer has the same structure as activeTournaments (minimal data)
          const zomerWithRounds = await prisma.tournament.findUnique({
            where: { tournament_id: latestZomer.tournament_id },
            select: {
              tournament_id: true,
              naam: true,
              rondes: true,
              type: true,
              rating_enabled: true,
              finished: true,
              is_youth: true,
              class_name: true,
              megaschaak_enabled: true,
              megaschaak_deadline: true,
              megaschaak_config: true,
              participations: {
                select: {
                  user_id: true,
                  score: true,
                  user: {
                    select: {
                      user_id: true,
                      voornaam: true,
                      achternaam: true,
                    }
                  }
                }
              },
              rounds: {
                select: {
                  round_id: true,
                  ronde_nummer: true,
                  ronde_datum: true,
                  type: true,
                  label: true,
                  _count: {
                    select: {
                      games: true
                    }
                  }
                },
                orderBy: {
                  ronde_datum: 'desc'
                }
              },
            },
          });
          if (zomerWithRounds) {
            resultTournaments.push(zomerWithRounds);
          }
        }
      }

      // Add is_sevilla_imported flag to rounds and tournament for frontend sorting
      return resultTournaments.map(tournament => ({
        ...tournament,
        is_sevilla_imported: tournament.rounds.some(round => round.type === 'REGULAR' && !round.label),
        rounds: tournament.rounds.map(round => ({
          ...round,
          is_sevilla_imported: round.type === 'REGULAR' && !round.label,
        }))
      }));
    }

    // For inactive or all tournaments, use normal filtering
    if (typeof active === 'boolean') {
      where.finished = !active;
    }
    if (typeof is_youth === 'boolean') {
      where.is_youth = is_youth;
    }

    // For non-active tournaments, also use minimal data to reduce memory usage
    const tournaments = await prisma.tournament.findMany({
      where,
      select: {
        tournament_id: true,
        naam: true,
        rondes: true,
        type: true,
        rating_enabled: true,
        finished: true,
        is_youth: true,
        class_name: true,
        megaschaak_enabled: true,
        megaschaak_deadline: true,
        megaschaak_config: true,
        participations: {
          select: {
            user_id: true,
            score: true,
            // Officiële eindrang (bij het afsluiten vastgelegd): winnaar in het archief
            final_rank: true,
            user: {
              select: {
                user_id: true,
                voornaam: true,
                achternaam: true,
              }
            }
          }
        },
        rounds: {
          select: {
            round_id: true,
            ronde_nummer: true,
            ronde_datum: true,
            type: true,
            label: true,
          },
          orderBy: {
            ronde_datum: 'desc'
          }
        },
      },
    });

    // Add is_sevilla_imported flag to rounds and tournament for frontend sorting
    return tournaments.map(tournament => ({
      ...tournament,
      is_sevilla_imported: tournament.rounds.some(round => round.type === 'REGULAR' && !round.label), // Check if any round is Sevilla imported
      rounds: tournament.rounds.map(round => ({
        ...round,
        is_sevilla_imported: round.type === 'REGULAR' && !round.label, // Sevilla rondes hebben geen label
      }))
    }));
  } catch (error) {
    throw handleDBError(error);
  }
};


export const getTournamentById = async (tournament_id: number): Promise<Tournament> => {
  try {
    const tournament = await prisma.tournament.findUnique({
      where: {
        tournament_id,
      },
      select: {
        tournament_id: true,
        naam: true,
        rondes: true,
        type: true,
        rating_enabled: true,
        finished: true,
        is_youth: true,
        class_name: true,
        megaschaak_enabled: true,
        megaschaak_deadline: true,
        megaschaak_config: true,
        participations: {
          select: {
            user_id: true,
            tournament_id: true,
            score: true,
            buchholz: true,
            sonnebornBerger: true,
            tie_break: true,
            wins: true,
            bye_round: true,
            sevilla_initial_rating: true,
            sevilla_rating_change: true,
            user: {
              select: {
                user_id: true,
                voornaam: true,
                achternaam: true,
                schaakrating_elo: true,
              }
            }
          }
        },
        rounds: {
          select: {
            round_id: true,
            tournament_id: true,
            ronde_nummer: true,
            ronde_datum: true,
            startuur: true,
            type: true,
            label: true,
            calendar_event_id: true,
            games: {
              select: {
                game_id: true,
                round_id: true,
                speler1_id: true,
                speler2_id: true,
                winnaar_id: true,
                result: true,
                uitgestelde_datum: true,
                board_position: true,
                original_game_id: true,
                speler1: {
                  select: {
                    user_id: true,
                    voornaam: true,
                    achternaam: true,
                    schaakrating_elo: true,
                  }
                },
                speler2: {
                  select: {
                    user_id: true,
                    voornaam: true,
                    achternaam: true,
                    schaakrating_elo: true,
                  }
                },
                winnaar: {
                  select: {
                    user_id: true,
                    voornaam: true,
                    achternaam: true,
                  }
                },
              },
            },
          },
        },
      },
    });

    if (!tournament) {
      throw ServiceError.notFound('No tournament with this id exists');
    }

    // Toon binnen de competitie altijd de rating van bij de start (snapshot),
    // zodat de elo's niet veranderen wanneer de competitie wordt afgesloten.
    const initialRatings = new Map<number, number>();
    for (const p of tournament.participations) {
      if (p.sevilla_initial_rating != null) {
        initialRatings.set(p.user_id, p.sevilla_initial_rating);
      }
    }

    // Add is_sevilla_imported flag to rounds and tournament for frontend sorting
    const tournamentWithSevillaFlag = {
      ...tournament,
      participations: tournament.participations.map(p => ({
        ...p,
        user: withInitialRating(p.user, initialRatings),
      })),
      is_sevilla_imported: tournament.rounds.some(round => round.type === 'REGULAR' && !round.label), // Check if any round is Sevilla imported
      rounds: tournament.rounds.map(round => ({
        ...round,
        is_sevilla_imported: round.type === 'REGULAR' && !round.label, // Sevilla rondes hebben geen label
        games: round.games.map(game => ({
          ...game,
          speler1: withInitialRating(game.speler1, initialRatings),
          speler2: withInitialRating(game.speler2, initialRatings),
        })),
      }))
    };

    return tournamentWithSevillaFlag;
  } catch (error) {
    throw handleDBError(error);
  }
};

export const removeTournament = async (tournament_id: number): Promise<void> => {
  try {
    await prisma.$transaction(async (prisma) => {
      await prisma.participation.deleteMany({
        where: { tournament_id },
      });

      const rounds = await prisma.round.findMany({
        where: { tournament_id },
        select: { round_id: true },
      });

      for (const round of rounds) {
        await prisma.game.deleteMany({
          where: { round_id: round.round_id },
        });
      }

      await prisma.round.deleteMany({
        where: { tournament_id },
      });

      await prisma.tournament.delete({
        where: { tournament_id },
      });
    });
  } catch (error) {
    throw handleDBError(error);
  }
};

export const updateTournament = async (tournament_id: number, changes: TournamentUpdateInput) => {
  try {
    const { participations, ...restOfChanges } = changes;

    const updateData: any = {
      ...restOfChanges,
    };

    if (participations) {
      updateData.participations = {
        deleteMany: {},
        create: participations.map((userId: number) => ({ user: { connect: { user_id: userId } } })),
      };
    }

    return await prisma.tournament.update({
      where: {
        tournament_id,
      },
      data: updateData,
      select: {
        tournament_id: true,
        naam: true,
        rondes: true,
        type: true,
        rating_enabled: true,
        finished: true,
        is_youth: true,
        class_name: true,
        megaschaak_enabled: true,
        megaschaak_deadline: true,
        megaschaak_config: true,
        participations: {
          select: {
            user_id: true,
            tournament_id: true,
            score: true,
            user: {
              select: {
                user_id: true,
                voornaam: true,
                achternaam: true,
              }
            }
          }
        },
      },
    });
  } catch (error) {
    throw handleDBError(error);
  }
};

export const addParticipation = async (tournament_id: number, user_id: number): Promise<Participation> => {
  try {
    // Snapshot van de rating bij inschrijving: de getoonde elo binnen de competitie
    // blijft die van bij de start, ook nadat de competitie is afgesloten.
    const user = await prisma.user.findUnique({
      where: { user_id },
      select: { schaakrating_elo: true },
    });

    return await prisma.participation.create({
      data: {
        tournament: { connect: { tournament_id } },
        user: { connect: { user_id } },
        score: 0,
        buchholz: 0,
        sonnebornBerger: 0,
        opponents: '',
        color_history: '',
        bye_round: null,
        sevilla_initial_rating: user?.schaakrating_elo ?? null,
      },
    });
  } catch (error) {
    throw handleDBError(error);
  }
};

export const removeParticipation = async (tournament_id: number, user_id: number): Promise<void> => {
  try {
    await prisma.participation.delete({
      where: {
        user_id_tournament_id: {
          user_id,
          tournament_id,
        },
      },
    });
  } catch (error) {
    throw handleDBError(error);
  }
};

export const finalizeTournamentRatings = async (
  tournament_id: number
): Promise<void> => {
  const K_FACTOR = 32;

  try {
    // 1) Haal alle deelnames met de bijbehorende user‐ratings
    const parts = await prisma.participation.findMany({
      where: { tournament_id },
      include: {
        user: {
          select: {
            user_id: true,
            schaakrating_elo: true,
            schaakrating_max: true,
          },
        },
      },
    });
    if (parts.length === 0) {
      throw ServiceError.validationFailed("Geen deelnemers voor dit toernooi");
    }

    // 2) Haal alle games van dit toernooi
    const games = await prisma.game.findMany({
      where: { round: { tournament_id } },
    });

    // 3) Init stats: oude rating, score=0, expected=0
    type Stats = { oldRating: number; score: number; expected: number };
    const stats: Record<number, Stats> = {};
    for (const p of parts) {
      stats[p.user_id] = {
        oldRating: p.user.schaakrating_elo,
        score: 0,
        expected: 0,
      };
    }

    // 4) Vul score & expected op basis van game.result
    for (const g of games) {
      const a = stats[g.speler1_id]!;
      // bye‐game?
      if (g.speler2_id == null) {
        if (g.winnaar_id === g.speler1_id) {
          a.score += 1;
        }
        continue;
      }
      const b = stats[g.speler2_id]!;

      // 4a) score toekennen - enkel echt gespeelde uitslagen tellen voor Elo.
      // Reglementaire/afgesproken varianten (bv. "1-0R", "0-1FF", "1/2-1/2R") en andere
      // niet-exacte uitslagen slaan we volledig over: geen score EN geen expected-score,
      // anders vertekent het de rating (expected zou dan wel meetellen, score niet).
      let countsForElo = true;
      switch (g.result) {
        case "1-0":
          a.score += 1;
          break;
        case "0-1":
          b.score += 1;
          break;
        case "1/2-1/2":
          a.score += 0.5;
          b.score += 0.5;
          break;
        default:
          countsForElo = false;
          break;
      }
      if (!countsForElo) continue;

      // 4b) expected-score volgens Elo-formule
      const ea = 1 / (1 + 10 ** ((b.oldRating - a.oldRating) / 400));
      const eb = 1 / (1 + 10 ** ((a.oldRating - b.oldRating) / 400));
      a.expected += ea;
      b.expected += eb;
    }

    // 5) Pas nieuwe ratings toe in één transaction
    const period = currentPeriod();
    await prisma.$transaction(
      parts.flatMap((p) => {
        const userId = p.user_id;
        const s = stats[userId]!;              // non-null assert
        const { oldRating, score, expected } = s;

        const delta     = Math.round(K_FACTOR * (score - expected));
        const newRating = oldRating + delta;
        const newMax    = Math.max(p.user.schaakrating_max ?? oldRating, newRating);

        return [
          prisma.user.update({
            where: { user_id: userId },
            data: {
              schaakrating_elo:        newRating,
              schaakrating_difference: delta,
              schaakrating_max:        newMax,
            },
          }),
          // Voegt een punt toe aan de ELIO-historiekgrafiek op het profiel (zelfde
          // maand => overschrijft, zie ratingService.updateRatingsForTournament).
          prisma.eloHistory.upsert({
            where: { user_id_period: { user_id: userId, period } },
            create: { user_id: userId, period, rating: newRating },
            update: { rating: newRating },
          }),
        ];
      })
    );
  } catch (error) {
    throw handleDBError(error);
  }
};

export const endTournament = async (tournament_id: number): Promise<void> => {
  const tour = await prisma.tournament.findUnique({
    where: { tournament_id },
    select: { rating_enabled: true, finished: true, naam: true, class_name: true }
  });
  if (!tour) throw ServiceError.notFound("Toernooi niet gevonden");
  if (tour.finished) throw ServiceError.conflict("Toernooi al afgesloten");

  // 1) als rating_enabled én herfst/lente: pas Elo toe (andere toernooien tellen niet voor ELIO)
  if (tour.rating_enabled && countsForElio(tour.naam, tour.class_name)) {
    await finalizeTournamentRatings(tournament_id);
  }

  // 2) sla podium op in erelijsten (top 3 winnaars)
  await saveTournamentPodium(tournament_id);

  // 3) markeer als afgewerkt
  await prisma.tournament.update({
    where: { tournament_id },
    data: { finished: true },
  });

  // 4) blitz: aparte blitzrating herberekenen (telt niet voor de ELIO).
  // Een fout hier mag het afsluiten zelf niet ongedaan maken.
  if (countsForBlitz(tour.naam)) {
    try {
      await recalculateBlitzRatings();
      invalidatePublicUsersCache();
    } catch (error) {
      getLogger().error('Blitzrating herberekenen mislukt', { tournament_id, error });
    }
  }
};