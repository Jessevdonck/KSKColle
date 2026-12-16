"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { getById, getUserBlitzHistory, getUserEloHistory } from "@/app/api/index"
import { useAuth } from "@/app/contexts/auth"
import { fetchWrappedGames, wrappedGamesKey } from "@/lib/wrappedData"
import { computeWrapped, defaultSeason, parseSeason, seasonLabel, seasonsWithGames, type Placement } from "@/lib/wrapped"
import WrappedStory from "./WrappedStory"

const SWR_OPTS = { revalidateOnFocus: false, shouldRetryOnError: false } as const

function FullScreenMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-800 p-6 text-center text-white">
      {children}
    </div>
  )
}

/** De Wrapped van de ingelogde speler. Andermans Wrapped bekijken kan niet. */
export default function WrappedPlayer() {
  const { user, ready } = useAuth()
  const search = useSearchParams()
  const router = useRouter()
  const id: number | undefined = user?.user_id
  // Het token staat enkel in de browser: pas na het laden beslissen (geen hydratatieverschil met de server)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const { data: games } = useSWR(id ? wrappedGamesKey(id) : null, () => fetchWrappedGames(id!), SWR_OPTS)
  const { data: placements } = useSWR<{ items: Placement[] }>(
    id ? ["wrapped-placements", id] : null,
    () => getById(`honors/user/${id}/placements`).catch(() => ({ items: [] })),
    SWR_OPTS,
  )
  const { data: eloHistory } = useSWR(id ? ["wrapped-elo", id] : null, () => getUserEloHistory(id!).catch(() => []), SWR_OPTS)
  const { data: blitzHistory } = useSWR(id ? ["wrapped-blitz", id] : null, () => getUserBlitzHistory(id!).catch(() => []), SWR_OPTS)

  const seasons = useMemo(() => (games ? seasonsWithGames(games) : []), [games])
  const requested = parseSeason(search.get("seizoen"))
  const season = requested != null && seasons.includes(requested) ? requested : defaultSeason(seasons)

  const wrapped = useMemo(() => {
    if (!games || !id || season == null || !placements || !eloHistory || !blitzHistory) return null
    return computeWrapped(games, id, season, { placements: placements.items, eloHistory, blitzHistory })
  }, [games, id, season, placements, eloHistory, blitzHistory])

  const seasonPicker = useMemo(
    () =>
      seasons.length > 1 ? (
        <select
          value={season ?? ""}
          onChange={(e) => router.replace(`/wrapped?seizoen=${seasonLabel(Number(e.target.value))}`)}
          className="rounded-full border border-white/40 bg-white/10 px-4 py-2 text-sm font-bold text-white backdrop-blur focus:outline-none focus:ring-2 focus:ring-white/70"
          aria-label="Seizoen"
        >
          {seasons.map((s) => (
            <option key={s} value={s} className="text-gray-900">
              Seizoen {seasonLabel(s)}
            </option>
          ))}
        </select>
      ) : null,
    [seasons, season, router],
  )

  if (mounted && ready && !user) {
    return (
      <FullScreenMessage>
        <p className="text-3xl font-black">Jouw Wrapped</p>
        <p className="max-w-sm text-white/80">Log in om je eigen seizoen te bekijken.</p>
        <Link href="/" className="rounded-full bg-white px-5 py-2 font-bold text-violet-900">
          Naar de homepagina
        </Link>
      </FullScreenMessage>
    )
  }

  if (!user || !games || !placements || !eloHistory || !blitzHistory) {
    return (
      <FullScreenMessage>
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/25 border-t-white" />
        <p className="text-lg font-bold">Je seizoen wordt ingepakt…</p>
      </FullScreenMessage>
    )
  }

  if (!wrapped) {
    return (
      <FullScreenMessage>
        <p className="text-3xl font-black">Nog geen Wrapped</p>
        <p className="max-w-sm text-white/80">
          Je speelde {season != null ? `in seizoen ${seasonLabel(season)} ` : ""}nog geen partijen met een uitslag.
        </p>
        <Link href="/" className="rounded-full bg-white px-5 py-2 font-bold text-violet-900">
          Terug
        </Link>
      </FullScreenMessage>
    )
  }

  return <WrappedStory wrapped={wrapped} name={`${user.voornaam} ${user.achternaam}`} closeHref="/" seasonPicker={seasonPicker} />
}
