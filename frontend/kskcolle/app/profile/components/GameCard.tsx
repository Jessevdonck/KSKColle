import Link from "next/link"
import { GameWithRoundAndTournament } from "@/data/types"
import { Card, CardContent } from "@/components/ui/card"
import { normalizedResultForDisplay } from "@/lib/gameResultDisplay"
import { isDrawResult, normalizeResultFlat } from "@/lib/countsAsSpeeldagPartij"
import PlayerLink from "@/app/components/PlayerLink"

interface GameCardProps {
  game: GameWithRoundAndTournament
  playerId: number
  compact?: boolean
}

export function GameCard({ game, playerId, compact }: GameCardProps) {
  const whitePlayerName = game.speler1_naam
  const blackPlayerName = game.speler2_naam
  const result = getGameResult(game)
  const isProfilePlayerWhite = game.speler1_id === playerId
  const roundTag = getRoundTag(game)

  return (
    <Card className={compact ? "border border-border/40" : undefined}>
      <CardContent className={compact ? "p-1.5" : "p-2"}>
        <div className={compact
          ? "grid grid-cols-[50px_minmax(0,1fr)_minmax(0,1fr)_minmax(52px,auto)] gap-1.5 text-xs"
          : "grid grid-cols-[80px_220px_1fr_100px] gap-3 text-sm"
        }>
          {/* Date */}
          {game.round && (
            <span className={`text-muted-foreground whitespace-nowrap self-center ${compact ? "text-[11px]" : "text-xs"}`}>
              {new Date(game.round.ronde_datum).toLocaleDateString('nl-BE', { day: '2-digit', month: '2-digit', year: '2-digit' })}
            </span>
          )}
          
          {/* Tournament and Round */}
          {game.round && (
            <Link
              href={`/toernooien/${game.round.tournament_id}`}
              className={`text-muted-foreground self-center truncate hover:text-mainAccent hover:underline ${compact ? "text-[11px]" : "text-xs"}`}
              title={game.round.tournament?.naam || 'Onbekend'}
            >
              {compact
                ? (game.round.tournament?.naam?.slice(0, 14) || 'Onbekend') +
                  (game.round.tournament?.naam &&
                  game.round.tournament.naam.length > 14
                    ? '…'
                    : '') +
                  ` ${roundTag}`
                : `${game.round.tournament?.naam || 'Onbekend'} ${roundTag}`}
            </Link>
          )}
          
          {/* Players - wit en zwart onder elkaar */}
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="h-2.5 w-2.5 bg-gray-300 rounded-full flex-shrink-0" />
              {isProfilePlayerWhite ? (
                <span className="font-semibold text-textColor truncate">{whitePlayerName}</span>
              ) : (
                <PlayerLink name={whitePlayerName} className="truncate text-xs" />
              )}
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="h-2.5 w-2.5 bg-gray-700 rounded-full flex-shrink-0" />
              {!isProfilePlayerWhite ? (
                <span className="font-semibold text-textColor truncate">{blackPlayerName}</span>
              ) : (
                <PlayerLink name={blackPlayerName} className="truncate text-xs" />
              )}
            </div>
          </div>
          
          {/* Result — vaste ruimte, geen overflow */}
          <div className="min-w-[52px] overflow-hidden flex justify-end items-center shrink-0">
            {result.pending ? (
              <span className="flex gap-1 pr-0.5" title={result.label} aria-label={result.label}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full bg-gray-300" />
                ))}
              </span>
            ) : (
              <span
                className={`truncate text-right max-w-full block tabular-nums ${compact ? "text-xs" : "text-sm"} ${result.text === "Uitgesteld" ? "text-muted-foreground" : "font-semibold text-textColor"}`}
                title={result.label}
              >
                {result.text}
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

type ResultDisplay = { text: string; label: string; pending?: boolean }

/**
 * Uitslag zoals op een wedstrijdblad: 1-0, 0-1, ½-½, met "FF" bij forfait. Een nog te spelen
 * partij toont grijze puntjes in plaats van tekst.
 */
function getGameResult(game: GameWithRoundAndTournament): ResultDisplay {
  const result = normalizedResultForDisplay(game.result?.trim() ?? null, game.uitgestelde_datum) ?? ""
  const flat = normalizeResultFlat(result)

  if (flat === "" || flat === "..." || flat === "NOT_PLAYED") return { text: "", label: "Nog te spelen", pending: true }
  if (flat === "UITGESTELD") return { text: "Uitgesteld", label: "Uitgesteld" }

  const forfait = flat.endsWith("FF") || flat.endsWith("R")
  const ff = forfait ? "FF" : ""
  if (isDrawResult(result)) return { text: `½-½${ff}`, label: forfait ? "Remise (forfait)" : "Remise" }
  if (flat.startsWith("1-0")) return { text: `1-0${ff}`, label: forfait ? "Wit wint door forfait" : "Wit wint" }
  if (flat.startsWith("0-1")) return { text: `0-1${ff}`, label: forfait ? "Zwart wint door forfait" : "Zwart wint" }
  if (flat.startsWith("0-0")) return { text: "0-0FF", label: "Dubbel forfait" }
  return { text: result, label: result }
}

function getRoundTag(game: GameWithRoundAndTournament): string {
  if (game.round?.type === "MAKEUP") {
    const label = game.round?.label || "";
    const m = label.match(/(\d+)/);
    if (m) return `I${m[1]}`;
    return `I${game.round.ronde_nummer}`;
  }
  return `R${game.round?.ronde_nummer ?? ""}`;
}


