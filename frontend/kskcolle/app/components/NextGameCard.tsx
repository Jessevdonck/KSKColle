"use client"

import Link from "next/link"
import useSWR from "swr"
import { Swords } from "lucide-react"
import { useAuth } from "../contexts/auth"
import { getById } from "../api/index"
import type { GameWithRoundAndTournament } from "@/data/types"
import { normalizedResultForDisplay } from "@/lib/gameResultDisplay"
import { HomePanel } from "./HomePanel"
import PlayerLink from "@/app/components/PlayerLink"

const isPending = (game: GameWithRoundAndTournament) => {
  const result = (normalizedResultForDisplay(game.result ?? null, game.uitgestelde_datum) ?? "").toLowerCase()
  return !result || result === "..." || result === "not_played" || result === "uitgesteld"
}

const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Eerstvolgende partij (vandaag of later) in een lopend toernooi. */
const findNextGame = (games: GameWithRoundAndTournament[]) =>
  games
    .filter((g) => g.speler2_id != null && !g.round?.tournament?.finished && isPending(g))
    .filter((g) => g.round?.ronde_datum && new Date(g.round.ronde_datum).getTime() >= startOfToday())
    .sort((a, b) => new Date(a.round.ronde_datum).getTime() - new Date(b.round.ronde_datum).getTime())[0]

/**
 * "Mijn volgende partij" op de homepage: je kleur (bolletje), je tegenstander en wanneer.
 * Verschijnt niet als je niet ingelogd bent of geen geplande partij hebt.
 */
export default function NextGameCard() {
  const { user } = useAuth()
  const userId: number | undefined = user?.user_id

  const { data } = useSWR<{ items: GameWithRoundAndTournament[] }>(
    userId ? ["nextGame", userId] : null,
    () => getById(`spel/speler/${userId}`).catch(() => ({ items: [] })),
    { revalidateOnFocus: false },
  )

  const game = data?.items ? findNextGame(data.items) : undefined
  if (!userId || !game) return null

  const isWhite = game.speler1_id === userId
  const opponent = isWhite ? game.speler2_naam : game.speler1_naam
  const tournament = game.round.tournament
  const when = new Date(game.round.ronde_datum).toLocaleDateString("nl-BE", {
    weekday: "short",
    day: "numeric",
    month: "short",
  })
  const href = tournament.is_youth
    ? `/youth/tournaments/${tournament.tournament_id}`
    : `/toernooien/${tournament.tournament_id}`

  return (
    <HomePanel icon={<Swords className="h-4 w-4" />} title="Mijn volgende partij">
      <Link
        href={href}
        title={`Jouw volgende partij: ${isWhite ? "wit" : "zwart"} tegen ${opponent}`}
        className="-mx-1.5 flex items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-white/10"
      >
        {/* Bolletje in je eigen kleur */}
        <span
          className={`h-3 w-3 shrink-0 rounded-full border border-white ${isWhite ? "bg-white" : "bg-zinc-900"}`}
          aria-label={isWhite ? "Wit" : "Zwart"}
        />
        <span className="min-w-0 flex-1">
          <PlayerLink name={opponent} nested className="block truncate text-sm font-semibold text-white" />
          <span className="block truncate text-xs text-white/60">{tournament.naam}</span>
        </span>
        <span className="shrink-0 text-right text-xs text-white/80">
          {when}
          {game.round.startuur ? <span className="block text-white/60">{game.round.startuur}</span> : null}
        </span>
      </Link>
    </HomePanel>
  )
}
