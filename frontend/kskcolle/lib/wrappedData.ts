import { axios, getById } from "@/app/api/index"
import type { GameWithRoundAndTournament } from "@/data/types"

/** Partijen van de ingelogde speler voor de Wrapped (gedeelde SWR-sleutel voor pagina en aankondiging). */
export const wrappedGamesKey = (userId: number) => ["wrapped-games", userId] as const

export const fetchWrappedGames = (userId: number): Promise<GameWithRoundAndTournament[]> =>
  getById(`spel/speler/${userId}`)
    .then((d: { items?: GameWithRoundAndTournament[] }) => d?.items ?? [])
    .catch(() => [])

/** localStorage-sleutel: deze speler zag de aankondiging voor dit seizoen al. */
export const wrappedSeenKey = (userId: number, season: number) => `kskcolle:wrapped-seen:${userId}:${season}`

/** Laatste seizoen waarvan de ingelogde speler de melding zag, zoals de server het bijhoudt (null = nog nooit). */
export const fetchWrappedSeenSeason = (): Promise<number | null> =>
  axios.get("users/me/wrapped").then(({ data }) => (typeof data?.season === "number" ? data.season : null))

/** Bewaar op de server dat de melding van dit seizoen gezien of weggeklikt is (op elk toestel). */
export const markWrappedSeen = (season: number): Promise<unknown> =>
  axios.put("users/me/wrapped", { season }).catch(() => undefined)
