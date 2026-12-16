import { getById } from "@/app/api/index"
import type { GameWithRoundAndTournament } from "@/data/types"

/** Partijen van de ingelogde speler voor de Wrapped (gedeelde SWR-sleutel voor pagina en aankondiging). */
export const wrappedGamesKey = (userId: number) => ["wrapped-games", userId] as const

export const fetchWrappedGames = (userId: number): Promise<GameWithRoundAndTournament[]> =>
  getById(`spel/speler/${userId}`)
    .then((d: { items?: GameWithRoundAndTournament[] }) => d?.items ?? [])
    .catch(() => [])

/** localStorage-sleutel: deze speler zag de aankondiging voor dit seizoen al. */
export const wrappedSeenKey = (userId: number, season: number) => `kskcolle:wrapped-seen:${userId}:${season}`
