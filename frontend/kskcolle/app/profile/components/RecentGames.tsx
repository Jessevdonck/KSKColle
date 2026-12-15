"use client"

import React, { useMemo } from 'react'
import { GameWithRoundAndTournament } from "@/data/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { GameCard } from './GameCard'
import { ScrollList } from "./RatingKind"

interface RecentGamesProps {
  games: { items: GameWithRoundAndTournament[] } | GameWithRoundAndTournament[]
  playerId: number
  compact?: boolean
  /** Desktop: de volledige hoogte van de ouder vullen; de lijst scrolt erbinnen */
  fill?: boolean
}

export default function RecentGames({ games, playerId, compact, fill }: RecentGamesProps) {
  const sortedGamesArray = useMemo(() => {
    const gamesArray = Array.isArray(games) ? games : games?.items || []
    return [...gamesArray].sort(
      (a, b) => new Date(b.round.ronde_datum).getTime() - new Date(a.round.ronde_datum).getTime(),
    )
  }, [games])

  if (sortedGamesArray.length === 0) {
    return (
      <Card className="w-full border border-border/50">
        <CardHeader className={compact ? "py-3 px-4" : undefined}>
          <CardTitle className={compact ? "text-sm font-semibold" : undefined}>Recente partijen</CardTitle>
        </CardHeader>
        <CardContent className={compact ? "pt-0 px-4 pb-4" : undefined}>
          <p className="text-muted-foreground text-sm">Geen recente partijen.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={`w-full border border-border/50 ${fill ? "lg:flex lg:h-full lg:flex-col" : ""}`}>
      <CardHeader className={compact ? "py-3 px-4" : undefined}>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className={compact ? "text-sm font-semibold" : undefined}>Recente partijen</CardTitle>
        </div>
      </CardHeader>
      <CardContent
        className={`${compact ? "pt-0 px-4 pb-4" : ""} ${fill ? "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col" : ""}`}
      >
        <ScrollList className={fill ? "max-h-[16.5rem] lg:max-h-none lg:min-h-0 lg:flex-1" : ""}>
          {sortedGamesArray.map((game, index) => (
            <GameCard key={game.game_id || index} game={game} playerId={playerId} compact={compact} />
          ))}
        </ScrollList>
      </CardContent>
    </Card>
  )
}
