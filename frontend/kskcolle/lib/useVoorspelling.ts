import useSWR from "swr"
import { getById } from "@/app/api/index"
import type { VoorspellingPartij } from "./winChance"

/**
 * Gegevens voor de winstkans van een reeks partijen in één verzoek (bv. een hele ronde).
 * Het balkje in de rondelijst en het partijvenster gebruiken dit allebei, zodat ze
 * dezelfde kans tonen.
 */
export function useVoorspelling(
  tournamentId: number | undefined,
  pairs: Array<[number, number]>,
  before: string | Date | null | undefined,
  enabled = true,
) {
  const pairsKey = pairs.map(([a, b]) => `${a}-${b}`).join(",")
  const beforeIso = before ? new Date(before).toISOString() : ""
  const { data } = useSWR<Record<number, VoorspellingPartij[]>>(
    enabled && tournamentId && pairsKey ? ["voorspelling", tournamentId, pairsKey, beforeIso] : null,
    () =>
      getById(
        `spel/voorspelling?tournament_id=${tournamentId}&pairs=${pairsKey}${beforeIso ? `&before=${encodeURIComponent(beforeIso)}` : ""}`,
      )
        .then((d: { items?: Record<number, VoorspellingPartij[]> }) => d.items ?? {})
        .catch(() => null),
    { revalidateOnFocus: false },
  )
  return data ?? null
}
