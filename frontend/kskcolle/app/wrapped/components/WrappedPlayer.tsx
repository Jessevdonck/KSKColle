"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { getById, getUserBlitzHistory, getUserEloHistory } from "@/app/api/index"
import type { GameWithRoundAndTournament } from "@/data/types"
import { profileUrl, useProfileNames } from "@/lib/profileLinks"
import { computeWrapped, defaultSeason, parseSeason, seasonLabel, seasonsWithGames, type Placement } from "@/lib/wrapped"
import WrappedStory from "./WrappedStory"

const SWR_OPTS = { revalidateOnFocus: false, shouldRetryOnError: false } as const

function slugToName(slug: string) {
  const parts = decodeURIComponent(slug).split("_").filter(Boolean)
  const cap = (p: string) => p.charAt(0).toUpperCase() + p.slice(1)
  return parts.length ? { voornaam: cap(parts[0]), achternaam: parts.slice(1).map(cap).join(" ") } : null
}

function FullScreenMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-700 p-6 text-center text-white">
      {children}
    </div>
  )
}

export default function WrappedPlayer() {
  const params = useParams()
  const search = useSearchParams()
  const router = useRouter()
  const slug = typeof params.name === "string" ? params.name : params.name?.[0] ?? ""
  const { findBySlug, loaded } = useProfileNames()
  const nameParts = findBySlug(slug) ?? (loaded ? slugToName(slug) : null)

  const { data: player, error: playerError } = useSWR<{ user_id: number; voornaam: string; achternaam: string; avatar_url?: string | null }>(
    nameParts ? ["wrapped-player", nameParts.voornaam, nameParts.achternaam] : null,
    () =>
      getById(
        `users/by-name/public?voornaam=${encodeURIComponent(nameParts!.voornaam)}&achternaam=${encodeURIComponent(nameParts!.achternaam)}`,
      ),
    SWR_OPTS,
  )
  const id = player?.user_id
  const { data: gamesData } = useSWR<{ items: GameWithRoundAndTournament[] }>(
    id ? ["wrapped-games", id] : null,
    () => getById(`spel/speler/${id}/public`).catch(() => ({ items: [] })),
    SWR_OPTS,
  )
  const { data: placements } = useSWR<{ items: Placement[] }>(
    id ? ["wrapped-placements", id] : null,
    () => getById(`honors/user/${id}/placements`).catch(() => ({ items: [] })),
    SWR_OPTS,
  )
  const { data: eloHistory } = useSWR(id ? ["wrapped-elo", id] : null, () => getUserEloHistory(id!).catch(() => []), SWR_OPTS)
  const { data: blitzHistory } = useSWR(id ? ["wrapped-blitz", id] : null, () => getUserBlitzHistory(id!).catch(() => []), SWR_OPTS)

  const games = gamesData?.items
  const seasons = useMemo(() => (games ? seasonsWithGames(games) : []), [games])
  const requested = parseSeason(search.get("seizoen"))
  const season = requested != null && seasons.includes(requested) ? requested : defaultSeason(seasons)

  const wrapped = useMemo(() => {
    if (!games || !id || season == null || !placements || !eloHistory || !blitzHistory) return null
    return computeWrapped(games, id, season, {
      placements: placements.items,
      eloHistory,
      blitzHistory,
    })
  }, [games, id, season, placements, eloHistory, blitzHistory])

  const name = player ? `${player.voornaam} ${player.achternaam}` : ""
  const profileHref = player ? profileUrl(player.voornaam, player.achternaam) : "/"

  const seasonPicker = useMemo(
    () =>
      seasons.length > 1 ? (
        <select
          value={season ?? ""}
          onChange={(e) => router.replace(`/wrapped/${slug}?seizoen=${seasonLabel(Number(e.target.value))}`)}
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
    [seasons, season, router, slug],
  )

  if (playerError || (loaded && !nameParts)) {
    return (
      <FullScreenMessage>
        <p className="text-2xl font-black">Speler niet gevonden</p>
        <Link href="/wrapped" className="rounded-full bg-white px-5 py-2 font-bold text-violet-900">
          Kies een speler
        </Link>
      </FullScreenMessage>
    )
  }

  const loading = !games || !placements || !eloHistory || !blitzHistory
  if (loading) {
    return (
      <FullScreenMessage>
        <div className="text-6xl animate-bounce">♟️</div>
        <p className="text-lg font-bold">Je seizoen wordt ingepakt…</p>
      </FullScreenMessage>
    )
  }

  if (!wrapped) {
    return (
      <FullScreenMessage>
        <p className="text-5xl">🤷</p>
        <p className="text-2xl font-black">Geen partijen gevonden</p>
        <p className="max-w-sm text-white/80">
          {name || "Deze speler"} speelde {season != null ? `in seizoen ${seasonLabel(season)} ` : ""}geen partijen met een uitslag.
        </p>
        <Link href={profileHref} className="rounded-full bg-white px-5 py-2 font-bold text-violet-900">
          Naar het profiel
        </Link>
      </FullScreenMessage>
    )
  }

  return (
    <WrappedStory
      wrapped={wrapped}
      name={name}
      avatarUrl={player?.avatar_url ?? null}
      profileHref={profileHref}
      seasonPicker={seasonPicker}
    />
  )
}
