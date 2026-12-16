"use client"

import { useMemo } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Trophy } from "lucide-react"
import { getAll } from "../../api/index"
import { DEFAULT_SWR_OPTIONS } from "@/lib/swrConfig"
import { buildEditions, seriesByKey, type SeriesKey, type SeriesTournament } from "@/lib/tournamentSeries"
import TournamentDetails from "./TournamentDetails"
import { SERIES_ICONS } from "./SeriesNav"

/** Pagina van een toernooireeks: toont de huidige (laatst gespeelde) editie. */
export default function SeriesPage({ seriesKey }: { seriesKey: SeriesKey }) {
  const series = seriesByKey(seriesKey)
  const Icon = SERIES_ICONS[seriesKey]

  // Zelfde SWR-sleutels als de toernooidetailpagina, zodat die data hergebruikt wordt
  const { data: active, error: activeError } = useSWR<SeriesTournament[]>(
    "tournament?active=true&is_youth=false",
    () => getAll("tournament", { active: "true", is_youth: "false" }),
    DEFAULT_SWR_OPTIONS,
  )
  const { data: inactive, error: inactiveError } = useSWR<SeriesTournament[]>(
    "tournament?active=false&is_youth=false",
    () => getAll("tournament", { active: "false", is_youth: "false" }),
    DEFAULT_SWR_OPTIONS,
  )

  const latest = useMemo(
    () => (active && inactive ? buildEditions([...active, ...inactive], seriesKey)[0] : undefined),
    [active, inactive, seriesKey],
  )

  if (activeError || inactiveError) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-600">Er is een fout opgetreden bij het laden van de {series.name.toLowerCase()}.</p>
      </div>
    )
  }

  if (!active || !inactive) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-mainAccent" />
          <p className="text-gray-600">{series.name} laden...</p>
        </div>
      </div>
    )
  }

  if (!latest) {
    return (
      <div className="flex min-h-screen items-center justify-center px-3">
        <div className="max-w-sm text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-mainAccent/10 text-mainAccent">
            <Icon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-semibold text-gray-900">{series.name}</h1>
          <p className="mt-1 text-sm text-gray-600">Er is nog geen editie van dit toernooi beschikbaar.</p>
          <Link
            href={`/erelijsten/${series.erelijst}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-mainAccent px-3 py-1.5 text-sm font-semibold text-white"
          >
            <Trophy className="h-4 w-4" />
            Bekijk de erelijst
          </Link>
        </div>
      </div>
    )
  }

  return <TournamentDetails key={latest.linkId} tournamentId={latest.linkId} />
}
