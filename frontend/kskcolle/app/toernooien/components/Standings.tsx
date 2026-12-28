"use client"

import { sevillaBuchholz, isAbsenceRow } from "@/lib/sevillaBuchholz"
import Link from "next/link"
import { Medal, User, X, Calendar } from "lucide-react"
import { useMemo, useState } from "react"
import useSWR from "swr"
import { useAuth } from "../../contexts/auth"
import * as api from "../../api/index.js"
import type { PartijOverzicht } from "@/data/partij"
import ChessboardIcon from "@/components/ChessboardIcon"
import { normalizedResultForDisplay } from "@/lib/gameResultDisplay"
import {
  countsAsSpeeldagPartij,
  isDecidedGameWithOpponentResult,
  isDrawResult,
  normalizeResultFlat,
} from "@/lib/countsAsSpeeldagPartij"
import { collectTieBreakGames } from "@/lib/collectTieBreakGames"
import {
  countsEveryPairMeetingForTieBreak,
  getTieBreakColumnLabel,
  isBlitzkampioenschapTieBreak,
  isLentecompetitieTieBreak,
  isLodeBuitenCompetitieLente2026,
  isLodeVanLandeghem,
  showsElioRatingChange,
  usesBuchholzWorstTieBreak,
  usesWinsTieBreak,
} from "./tieBreakLente"
import PlayerLink from "@/app/components/PlayerLink"
import { isVoorrondeReeks } from "@/lib/tournamentSeries"

interface StandingsProps {
  tournament: {
    tournament_id: number
    naam: string
    class_name?: string | null
    rondes: number
    type: "SWISS" | "ROUND_ROBIN"
    rating_enabled?: boolean
    is_youth?: boolean
    participations: Array<{
      user: {
        user_id: number
        voornaam: string
        achternaam: string
        schaakrating_elo?: number
      }
      sevilla_rating_change?: number | null
      tie_break?: number | null
      score?: number | null
    }>
  }
  rounds: Array<{
    round_id: number
    ronde_nummer: number
    type: 'REGULAR' | 'MAKEUP'
    games: Array<{
      game_id: number
      original_game_id?: number | null
      speler1: { user_id: number; voornaam: string; achternaam: string; schaakrating_elo?: number }
      speler2: { user_id: number; voornaam: string; achternaam: string; schaakrating_elo?: number } | null
      result: string | null
      uitgestelde_datum?: string | null
      round?: { type: 'REGULAR' | 'MAKEUP' }
    }>
  }>
}

interface PlayerScore {
  user_id: number
  voornaam: string
  achternaam: string
  score: number
  gamesPlayed: number
  tieBreak: number
  /** Overwinningen, forfaitwinst inbegrepen */
  wins: number
  ratingDifference?: number | null
  schaakrating_elo?: number
}

interface PlayerGame {
  round: number
  opponent: string | null
  opponentRating?: number | null
  result: string | null
  color: "white" | "black" | null
  score: number
  isRealBye?: boolean
  gameId?: number
  whiteId?: number
  blackId?: number | null
}

const createUrlFriendlyName = (voornaam: string, achternaam: string) =>
  `${voornaam.toLowerCase()}_${achternaam.toLowerCase()}`.replace(/\s+/g, "_")

export default function Standings({ tournament, rounds }: StandingsProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerScore | null>(null)

  // Partijen met notatie in de partijendatabase van de ingelogde speler. Enkel eigen partijen:
  // de API geeft niets van anderen terug, dus bij partijen van anderen verschijnt geen icoon.
  const { user } = useAuth()
  const { data: mijnPartijen } = useSWR<PartijOverzicht[]>(
    user && selectedPlayer ? ["partijen", user.user_id] : null,
    () => api.getMijnPartijen(),
  )
  const notatieZoeker = useMemo(() => {
    const metNotatie = (mijnPartijen ?? []).filter(
      (p) => p.heeft_notatie && p.toernooi.tournament_id === tournament.tournament_id,
    )
    const perId = new Map(metNotatie.map((p) => [p.game_id, p.game_id]))
    // Uitgestelde partij: de notatie kan aan de inhaalpartij hangen (ander game_id, zelfde kleuren)
    const perPaar = new Map<string, number[]>()
    for (const p of metNotatie) {
      const k = `${p.wit.user_id}-${p.zwart?.user_id}`
      perPaar.set(k, [...(perPaar.get(k) ?? []), p.game_id])
    }
    return (g: PlayerGame): number | undefined => {
      if (g.gameId == null) return undefined
      const direct = perId.get(g.gameId)
      if (direct) return direct
      const paar = perPaar.get(`${g.whiteId}-${g.blackId}`)
      return paar?.length === 1 ? paar[0] : undefined
    }
  }, [mijnPartijen, tournament.tournament_id])

  const isLentecompetitie = isLentecompetitieTieBreak(tournament)
  const tieBreakLabel = getTieBreakColumnLabel(tournament)
  // Ratingwinst (+/-) enkel bij Elio-competities (herfst & lente)
  const showRatingChange = showsElioRatingChange(tournament)

  const playerScores = calculateStandings(tournament, rounds)
  
  // Find player with biggest rating gain
  const maxRatingGain = Math.max(...playerScores.map(p => p.ratingDifference || 0))

  // In een voorronde-reeks (bv. Derde Klasse A in 2000) krijgt de top 3 geen medaille
  const medailles = !isVoorrondeReeks(tournament.class_name)

  const getPositionIcon = (position: number) => {
    switch (medailles ? position : 0) {
      case 1:
        return <Medal className="h-4 w-4 text-yellow-500" />
      case 2:
        return <Medal className="h-4 w-4 text-gray-400" />
      case 3:
        return <Medal className="h-4 w-4 text-yellow-600" />
      default:
        return <span className="text-xs font-bold text-gray-600 w-4 text-center">{position}</span>
    }
  }

  const getPositionStyle = (position: number) => {
    const base = "flex items-center justify-center w-6 h-6 rounded-full font-bold transition-all"
    switch (medailles ? position : 0) {
      case 1:
        return `${base} bg-gradient-to-br from-yellow-400 to-yellow-500 text-white shadow-md`
      case 2:
        return `${base} bg-gradient-to-br from-gray-300 to-gray-400 text-white shadow-sm`
      case 3:
        return `${base} bg-gradient-to-br from-yellow-500 to-yellow-600 text-white shadow-sm`
      default:
        return `${base} bg-gradient-to-br from-neutral-100 to-neutral-200 text-gray-700`
    }
  }

  const getPlayerHistory = (playerId: number): PlayerGame[] => {
    const history: PlayerGame[] = []

    rounds.forEach((round) => {
      // Skip makeup rounds - scores are shown in original rounds
      if (round.type === 'MAKEUP') {
        return
      }

      const playerGame = round.games.find(
        (game) => game.speler1.user_id === playerId || game.speler2?.user_id === playerId,
      )

      if (playerGame) {
        const isPlayer1 = playerGame.speler1.user_id === playerId
        const opponent = isPlayer1 ? playerGame.speler2 : playerGame.speler1

        const eff = normalizedResultForDisplay(playerGame.result, playerGame.uitgestelde_datum)
        let score = 0
        const r = eff || ""
        if (r.startsWith("1-0")) {
          score = isPlayer1 ? 1 : 0
        } else if (r.startsWith("0-1")) {
          score = isPlayer1 ? 0 : 1
        } else if (
          eff === "½-½" ||
          eff === "1/2-1/2" ||
          eff === "-" ||
          eff === "�-�" ||
          eff === "1/2-1/2R" ||
          eff === "½-½R"
        ) {
          score = 0.5
        } else if (eff === "0.5-0") {
          // Absent with message - player gets 0.5 points
          score = isPlayer1 ? 0.5 : 0
        } else if (eff && eff.startsWith("ABS-")) {
          // Absent with message from Sevilla import - extract score
          const absScore = parseFloat(eff.substring(4)) || 0
          score = isPlayer1 ? absScore : 0
        } else if (eff === "uitgesteld") {
          // Postponed game - no score
          score = 0
        } else if (eff === "...") {
          // Game not played yet - no score
          score = 0
        }

        // Determine opponent display and game type
        let opponentDisplay: string | null = null
        let opponentRating: number | null = null
        let isRealBye = false
        
        if (opponent) {
          opponentDisplay = `${opponent.voornaam} ${opponent.achternaam}`
          opponentRating = opponent.schaakrating_elo || null
        } else {
          // No opponent - check if result contains ABS
          if (eff && eff.includes("ABS")) {
            opponentDisplay = "Abs with msg"
          } else if (eff && eff.endsWith("-0") && !eff.includes("ABS")) {
            // This is a BYE (result format like "1-0" or "0.5-0" from "Pairing alloc bye")
            // Extract the score from the result (e.g., "1-0" -> 1, "0.5-0" -> 0.5)
            const byeScore = parseFloat(eff.split("-")[0]) || 0
            if (Math.abs(byeScore - score) < 0.01) { // Check if score matches (accounting for floating point)
              opponentDisplay = null // Will be displayed as "BYE" in UI
              isRealBye = true
            } else {
              opponentDisplay = "Tegenstander onbekend"
            }
          } else if (eff && eff.startsWith("1-0") && score === 1) {
            // This is a real BYE (player gets 1 point)
            opponentDisplay = null // Will be displayed as "BYE" in UI
            isRealBye = true
          } else {
            // This is a normal game without opponent data - shouldn't happen but handle gracefully
            opponentDisplay = "Tegenstander onbekend"
          }
        }

        history.push({
          round: round.ronde_nummer,
          opponent: opponentDisplay,
          opponentRating: opponentRating,
          result: eff,
          color: isPlayer1 ? "white" : "black",
          score,
          isRealBye,
          gameId: playerGame.game_id,
          whiteId: playerGame.speler1.user_id,
          blackId: playerGame.speler2?.user_id ?? null,
        })
      } else {
        // Player is
        //  bye - BYE gives 0.5 points
        history.push({
          round: round.ronde_nummer,
          opponent: null,
          result: null,
          color: null,
          score: 0.5,
        })
      }
    })

    return history.sort((a, b) => a.round - b.round)
  }

  const getResultDisplay = (result: string | null, score: number) => {
    if (!result || result === '...') return "Nog te spelen"
    if (result === 'uitgesteld') return "Uitgesteld"
    if (result.endsWith("R") && score === 1) {
      return "Gewonnen FF"
    }
    if (result.endsWith("R") && score === 0) {
      return "Verloren FF"
    }
    if (score === 1) return "Winst"
    if (score === 0.5) {
      // Check if it's absent with message or draw
      if (result && result.includes("ABS")) return "Abs with msg"
      return "Remise"
    }
    if (score === 0) return "Verlies"
    
    // Handle special results
    switch (result) {
      case "1-0FF":
        return "Zwart forfait"
      case "0-1FF":
        return "Wit forfait"
      case "0-0":
        return "Scheidsrechterlijke beslissing"
      default:
        return result
    }
  }

  const getResultColor = (score: number, result?: string | null) => {
    if (result === 'uitgesteld') return "text-yellow-600 bg-yellow-50"
    if (score === 1) return "text-green-600 bg-green-50"
    if (score === 0.5) return "text-blue-600 bg-blue-50"
    if (score === 0) return "text-red-600 bg-red-50"
    return "text-gray-600 bg-gray-50"
  }

  return (
    <>
      {/* Mobile Layout - compact, zonder Elio */}
      <div className="block sm:hidden text-[0.85em]">
        <div className="space-y-1">
          {playerScores.map((player, idx) => {
            const position = idx + 1
            const isTop = medailles && position <= 3

            return (
              <div
                key={player.user_id}
                className={`rounded border px-2 py-1.5 flex items-center justify-between gap-2 ${
                  isTop
                    ? "bg-gradient-to-r from-mainAccent/5 to-mainAccentDark/5 border-mainAccent/20"
                    : "bg-surface border-gray-200"
                }`}
                onClick={() => setSelectedPlayer(player)}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className={`flex-shrink-0 ${getPositionStyle(position)}`}>{getPositionIcon(position)}</div>
                  <div className="font-semibold text-textColor text-xs truncate">
                    {player.voornaam} {player.achternaam}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 text-xs">
                  <span className={`font-bold ${isTop ? "text-mainAccent" : "text-textColor"}`}>
                    {player.score}
                  </span>
                  <span className="text-gray-500">{player.tieBreak.toFixed(1)}</span>
                  <span className="text-gray-400 flex items-center gap-0.5">
                    <User className="h-2.5 w-2.5" />
                    {player.gamesPlayed}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Desktop Layout */}
      <div className="hidden sm:block text-[0.9em]">
        {/* Headers */}
        <div className="bg-gray-50 border border-gray-200 rounded-t-lg px-1.5 py-0.5">
          <div className="flex items-center gap-1.5">
            <div className="w-5 text-center text-[0.7em] font-semibold text-gray-600">#</div>
            <div className="flex-1 text-[0.7em] font-semibold text-gray-600">Naam</div>
            {tournament.is_youth !== true && (
              <div className="hidden lg:block w-14 text-center text-[0.7em] font-semibold text-gray-600">Elio</div>
            )}
            <div className="w-9 text-center text-[0.7em] font-semibold text-gray-600">Punten</div>
            <div className="w-14 text-center text-[0.7em] font-semibold text-gray-600">
              {tieBreakLabel}
            </div>
            <div className="w-10 text-center text-[0.7em] font-semibold text-gray-600">Partijen</div>
          </div>
        </div>

        {/* Standings */}
        <div className="space-y-0.5 border-l border-r border-b border-gray-200 rounded-b-lg overflow-hidden">
          {playerScores.map((player, idx) => {
            const position = idx + 1
            const isTop = medailles && position <= 3
            const isBiggestRatingGain = player.ratingDifference === maxRatingGain && maxRatingGain > 0
            return (
              <div
                key={player.user_id}
                className={`transition-all hover:shadow-sm cursor-pointer ${
                  isTop
                    ? "bg-gradient-to-r from-mainAccent/5 to-mainAccentDark/5 border-mainAccent/20"
                    : "bg-surface hover:bg-gray-50"
                } ${idx === playerScores.length - 1 ? 'rounded-b-lg' : ''}`}
                onClick={() => setSelectedPlayer(player)}
              >
                <div className="px-1.5 py-0.5 flex items-center gap-1">
                  {/* Position */}
                  <div className="w-5 flex justify-center">
                    <div className={getPositionStyle(position)}>{getPositionIcon(position)}</div>
                  </div>

                  {/* Player Name */}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-textColor group-hover:text-mainAccent transition-colors text-xs">
                      {player.voornaam} {player.achternaam}
                    </div>
                  </div>

                  {/* Elio with Rating Difference - alleen op lg+ */}
                  {tournament.is_youth !== true && (
                    <div className="hidden lg:flex w-14 text-center text-[0.7em] font-medium text-gray-700 items-center justify-center gap-0.5">
                      <span>{player.schaakrating_elo || '-'}</span>
                      {showRatingChange && player.ratingDifference !== null && player.ratingDifference !== undefined && (
                        <span className={`text-xs font-bold ${
                          isBiggestRatingGain
                            ? "px-1 py-0.5 rounded bg-green-500 text-white shadow-lg"
                            : player.ratingDifference > 0 
                            ? "text-green-600" 
                            : player.ratingDifference < 0 
                            ? "text-red-600" 
                            : "text-gray-500"
                        }`}>
                          ({player.ratingDifference > 0 ? "+" : ""}{Math.round(player.ratingDifference)})
                        </span>
                      )}
                    </div>
                  )}

                  {/* Score */}
                  <div className="w-9 text-center">
                    <div className={`text-xs font-bold ${isTop ? "text-mainAccent" : "text-textColor"}`}>
                      {player.score}
                    </div>
                  </div>

                  {/* Tie-break */}
                  <div className="w-14 text-center text-[0.7em] text-gray-500">
                    {tournament.type === "SWISS" ? (
                      <span>{player.tieBreak.toFixed(1)}</span>
                    ) : (
                      <span>{player.tieBreak.toFixed(1)}</span>
                    )}
                  </div>

                  {/* Games Played */}
                  <div className="w-10 text-center text-[0.7em] text-gray-600 flex items-center justify-center gap-0.5">
                    <User className="h-3 w-3" />
                    {player.gamesPlayed}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Modal */}
      {selectedPlayer && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-surface rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
            {/* Header */}
            <div className="bg-gray-50 border-b border-mainAccent/20 p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-mainAccent/20 rounded-full flex items-center justify-center">
                  <User className="h-4 w-4 text-mainAccent" />
                </div>
                <div>
                  <Link
                    href={`/profile/${createUrlFriendlyName(selectedPlayer.voornaam, selectedPlayer.achternaam)}`}
                    className="text-base font-semibold text-textColor hover:text-mainAccent transition-colors"
                  >
                    {selectedPlayer.voornaam} {selectedPlayer.achternaam}{selectedPlayer.schaakrating_elo ? ` (${selectedPlayer.schaakrating_elo})` : ''}
                  </Link>
                  <p className="text-xs text-gray-600">Toernooi geschiedenis</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPlayer(null)}
                className="p-1.5 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-4 w-4 text-gray-500" />
              </button>
            </div>

            {/* Stats Summary */}
            <div className="p-3 border-b border-gray-200">
              <div className={`grid gap-3 ${selectedPlayer.ratingDifference !== null && selectedPlayer.ratingDifference !== undefined ? 'grid-cols-4' : 'grid-cols-3'}`}>
                <div className="text-center">
                  <div className="text-xl font-bold text-mainAccent">{selectedPlayer.score}</div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Punten</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-textColor">{selectedPlayer.gamesPlayed}</div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Partijen</div>
                </div>
                {selectedPlayer.ratingDifference !== null && selectedPlayer.ratingDifference !== undefined && (
                  <div className="text-center">
                    <div className={`text-xl font-bold ${
                      selectedPlayer.ratingDifference === maxRatingGain && maxRatingGain > 0
                        ? "px-3 py-1 rounded bg-green-500 text-white shadow-lg inline-block"
                        : selectedPlayer.ratingDifference > 0
                        ? "text-green-600"
                        : selectedPlayer.ratingDifference < 0
                        ? "text-red-600"
                        : "text-textColor"
                    }`}>
                      {selectedPlayer.ratingDifference > 0 ? "+" : ""}{Math.round(selectedPlayer.ratingDifference)}
                    </div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Rating Δ</div>
                  </div>
                )}
                <div className="text-center">
                  <div className="text-xl font-bold text-textColor">{selectedPlayer.tieBreak.toFixed(2)}</div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">
                    {tieBreakLabel}
                  </div>
                </div>
              </div>
            </div>

            {/* Games History */}
            <div className="p-3 max-h-80 overflow-y-auto">
              <h3 className="font-semibold text-textColor mb-2 flex items-center gap-1 text-sm">
                <Calendar className="h-3 w-3" />
                Partijen per ronde
              </h3>
              <div className="space-y-1">
                {getPlayerHistory(selectedPlayer.user_id).map((game, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-mainAccent/20 rounded-full flex items-center justify-center text-xs font-semibold text-mainAccent">
                        R{game.round}
                      </div>
                      <div>
                        {game.opponent && game.opponent !== "Abs with msg" && game.opponent !== "Tegenstander onbekend" ? (
                          <div className="flex items-center gap-1">
                            <PlayerLink name={game.opponent} className="font-medium text-xs text-textColor">
                              {game.opponent}{game.opponentRating ? ` (${game.opponentRating})` : ''}
                            </PlayerLink>
                            {(() => {
                              const partijId = notatieZoeker(game)
                              return partijId ? (
                                <Link
                                  href={`/partijen/${partijId}`}
                                  title="Bekijk de partij in je partijendatabase"
                                  aria-label="Bekijk de partij in je partijendatabase"
                                  className="rounded p-0.5 text-mainAccent transition-colors hover:bg-mainAccent/10"
                                >
                                  <ChessboardIcon className="h-3.5 w-3.5" />
                                </Link>
                              ) : null
                            })()}
                          </div>
                        ) : (
                          <div className="font-medium text-xs text-textColor">
                            {game.opponent || "BYE"}
                          </div>
                        )}
                        {game.color && (
                          <div className="text-xs text-gray-500">{game.color === "white" ? "Wit" : "Zwart"}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className={`px-1.5 py-0.5 rounded-full text-xs font-medium ${getResultColor(game.score, game.result)}`}>
                        {game.result ? getResultDisplay(game.result, game.score) : (game.isRealBye ? "Bye" : "Nog te spelen")}
                      </span>
                      <div className="text-sm font-bold text-textColor min-w-[1.5rem] text-center">{game.score}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-gray-200 bg-gray-50">
              <div className="flex justify-between items-center">
                <Link
                  href={`/profile/${createUrlFriendlyName(selectedPlayer.voornaam, selectedPlayer.achternaam)}`}
                  className="text-xs text-mainAccent hover:text-mainAccentDark transition-colors font-medium"
                >
                  Bekijk volledig profiel →
                </Link>
                <button
                  onClick={() => setSelectedPlayer(null)}
                  className="px-3 py-1.5 bg-mainAccent text-white rounded-lg hover:bg-mainAccentDark transition-colors text-xs font-medium"
                >
                  Sluiten
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function calculateStandings(tournament: StandingsProps["tournament"], rounds: StandingsProps["rounds"]): PlayerScore[] {
  // 1) init
  // Use scores from participation table (Sevilla scores) for Buchholz calculation
  const scoreMap: Record<number, number> = {}
  const calculatedScoreMap: Record<number, number> = {} // For display purposes
  const gamesPlayed: Record<number, number> = {}
  const wins: Record<number, number> = {}
  const buchholzList: Record<number, number[]> = {}
  const sbMap: Record<number, number> = {}
  /** Lente (Sevilla): Σ(PT_opp²) bij winst, ½×PT_opp² bij remise */
  const sbSquaredMap: Record<number, number> = {}

  const lodeBuitenCompetitie = isLodeBuitenCompetitieLente2026(tournament)
  const buitenCompetitieIds = new Set(
    lodeBuitenCompetitie
      ? tournament.participations
          .filter((p) =>
            isLodeVanLandeghem(p.user.voornaam, p.user.achternaam),
          )
          .map((p) => p.user.user_id)
      : [],
  )
  
  const isLentecompetitie = isLentecompetitieTieBreak(tournament)
  const isBlitzkampioenschap = isBlitzkampioenschapTieBreak(tournament)

  // Initialize with scores from participation table (Sevilla scores)
  // Separate list for worst calculation (excludes forfeits)
  const buchholzListForWorst: Record<number, number[]> = {}
  tournament.participations.forEach(({ user, score }) => {
    scoreMap[user.user_id] = buitenCompetitieIds.has(user.user_id) ? 0 : (score ?? 0) // Buiten competitie: 0 voor Buchholz
    calculatedScoreMap[user.user_id] = 0 // Calculate for display
    gamesPlayed[user.user_id] = 0
    wins[user.user_id] = 0
    buchholzList[user.user_id] = []
    buchholzListForWorst[user.user_id] = [] // For worst calculation (excludes forfeits)
    sbMap[user.user_id] = 0
    sbSquaredMap[user.user_id] = 0
  })

  // Tie-break / Buchholz / SB²: zelfde besliste partijen als kolom Partijen (incl. forfait, geen 0-0)
  const isPlayedGame = isDecidedGameWithOpponentResult;

  // 2) score & gamesPlayed
  rounds.forEach(({ games, type: roundType }) => {
    // Skip makeup rounds for points calculation - they don't count for standings
    const isMakeupRound = roundType === 'MAKEUP'
    
    if (!isMakeupRound) {
      // First, process all games with results (only for regular rounds)
      games.forEach(({ speler1, speler2, result, uitgestelde_datum }) => {
        const p1 = speler1.user_id
        const p2 = speler2?.user_id ?? null

        // Buiten competitie: partij telt niet mee voor stand; geen punten voor wie dan ook
        if (buitenCompetitieIds.has(p1) || (p2 != null && buitenCompetitieIds.has(p2))) {
          return
        }

        const eff = normalizedResultForDisplay(result, uitgestelde_datum)
        // Only count games that are actually played (not postponed or not yet played)
        const isPlayed = eff && eff !== "..." && eff !== "uitgesteld" && eff !== null

        if (isPlayed) {
          if (countsAsSpeeldagPartij(eff, p2)) {
            gamesPlayed[p1]++
            if (p2) gamesPlayed[p2]++
          }

          if (eff.startsWith("1-0")) {
            calculatedScoreMap[p1] += 1
            if (p2) wins[p1]++
          } else if (eff.startsWith("0-1") && p2) {
            calculatedScoreMap[p2] += 1
            wins[p2]++
          } else if (eff === "½-½" || eff === "1/2-1/2" || eff === "-" || eff === "�-�" || eff === "1/2-1/2R" || eff === "½-½R") {
            calculatedScoreMap[p1] += 0.5
            if (p2) calculatedScoreMap[p2] += 0.5
          } else if (eff === "0.5-0") {
            // Absent with message - player gets 0.5 points
            calculatedScoreMap[p1] += 0.5
          } else if (eff && eff.startsWith("ABS-")) {
            // Absent with message from Sevilla import - extract score
            const absScore = parseFloat(eff.substring(4)) || 0
            calculatedScoreMap[p1] += absScore
          }
        }
      })
    }

    // Then, check for BYE players (players who didn't play any game this round)
    // Only give BYE points for regular rounds, not makeup rounds
    if (!isMakeupRound) {
      const playersWhoPlayed = new Set<number>()
      games.forEach(({ speler1, speler2 }) => {
        playersWhoPlayed.add(speler1.user_id)
        if (speler2) playersWhoPlayed.add(speler2.user_id)
      })

      // Any participant who didn't play gets a BYE (0.5 points) - only for regular rounds
      // Buiten competitie: geen BYE-punten
      tournament.participations.forEach(({ user }) => {
        if (buitenCompetitieIds.has(user.user_id)) return
        if (!playersWhoPlayed.has(user.user_id)) {
          calculatedScoreMap[user.user_id] += 0.5
          // Note: BYE doesn't count as a played game, so gamesPlayed stays the same
        }
      })
    }
  })

  // 3) Buchholz & SB: Swiss = één partij per koppel; dubbel RR = elke ontmoeting (blitz/lente)
  const tieBreakGames = collectTieBreakGames(
    rounds,
    isPlayedGame,
    countsEveryPairMeetingForTieBreak(tournament),
  )
  tieBreakGames.forEach(({ p1, p2, result }) => {
    // Buiten competitie: partij telt niet mee voor tie-break
    if (buitenCompetitieIds.has(p1) || buitenCompetitieIds.has(p2)) return

    const oppScore1 = scoreMap[p2] ?? 0
    const oppScore2 = scoreMap[p1] ?? 0
    buchholzList[p1].push(oppScore1)
    buchholzList[p2].push(oppScore2)

    buchholzListForWorst[p1].push(scoreMap[p2] ?? 0)
    buchholzListForWorst[p2].push(scoreMap[p1] ?? 0)

    // Klassieke SB; Lente SB²: Σ(PT_eind_tegenstander)² bij winst, ½× bij remise (Sevilla-eindstand)
    const flat = normalizeResultFlat(result)
    if (flat.startsWith("1-0")) {
      sbMap[p1] += oppScore1
      if (isLentecompetitie) sbSquaredMap[p1] += oppScore1 * oppScore1
    } else if (flat.startsWith("0-1")) {
      sbMap[p2] += oppScore2
      if (isLentecompetitie) sbSquaredMap[p2] += oppScore2 * oppScore2
    } else if (isDrawResult(result)) {
      sbMap[p1] += oppScore1 * 0.5
      sbMap[p2] += oppScore2 * 0.5
      if (isLentecompetitie) {
        sbSquaredMap[p1] += 0.5 * (oppScore1 * oppScore1)
        sbSquaredMap[p2] += 0.5 * (oppScore2 * oppScore2)
      }
    }
  })

  // 3b) Zwitsers (o.a. herfst): Buchholz-worst zoals Sevilla (niet-gespeelde rondes, AWM, bye, forfait)
  const sevillaBhlz = usesBuchholzWorstTieBreak(tournament)
    ? sevillaBuchholz(
        tournament.participations.map((p) => p.user.user_id),
        collectTieBreakGames(rounds, isPlayedGame, false, true),
        rounds
          .filter((round) => round.type !== 'MAKEUP')
          .flatMap((round) => round.games)
          .filter((g) => isAbsenceRow(g.speler2?.user_id, g.result))
          .map((g) => ({ player: g.speler1.user_id })),
      )
    : null

  // 4) finally: bouw array met tieBreak
  // Use tie_break from database if available (set by fix script), otherwise calculate
  const players: PlayerScore[] = Object.entries(calculatedScoreMap).map(([uid, s]) => {
    const id = Number(uid)
    // Find participation to get tie_break from database
    const participation = tournament.participations.find(p => p.user.user_id === id)
    let tie: number

    // Lente: altijd SB² herberekend (Sevilla; DB kan oude Bh-W zijn).
    // Blitz / round robin: altijd SB herberekend (import staat vaak op SWISS + Bh-W in DB).
    if (isLentecompetitie) {
      tie = sbSquaredMap[id] ?? 0
    } else if (isBlitzkampioenschap || tournament.type === "ROUND_ROBIN") {
      tie = sbMap[id] ?? 0
    } else if (sevillaBhlz) {
      // Altijd herberekend: een in de DB bewaarde tie_break kan van een oudere berekening zijn
      tie = sevillaBhlz.get(id)?.buchholzWorst ?? 0
    } else if (participation?.tie_break !== null && participation?.tie_break !== undefined) {
      tie = participation.tie_break
    } else if (usesBuchholzWorstTieBreak(tournament)) {
      // Buchholz-worst: Buchholz (includes forfeits) minus de laagste opponent-score (from ALL games)
      const opps = buchholzList[id]
      const sum = opps.reduce((a, b) => a + b, 0)
      if (opps.length > 0) {
        const worst = Math.min(...opps)
        tie = sum - worst
      } else {
        tie = 0
      }
    } else {
      tie = sbMap[id] ?? 0
    }

    return {
      user_id: id,
      voornaam: "", // vullen we hieronder
      achternaam: "",
      score: s, // Use calculated score for display
      gamesPlayed: gamesPlayed[id],
      tieBreak: tie,
      wins: wins[id],
    }
  })

  // vul voornaam/achternaam, rating difference en rating
  tournament.participations.forEach(({ user, sevilla_rating_change }) => {
    const p = players.find((p) => p.user_id === user.user_id)!
    p.voornaam = user.voornaam
    p.achternaam = user.achternaam
    p.ratingDifference = sevilla_rating_change
    p.schaakrating_elo = user.schaakrating_elo
  })

  // Historische edities waarvan enkel de eindstand bewaard is (geen partijen):
  // punten en tie-break komen dan rechtstreeks uit de deelname.
  const hasAnyGame = rounds.some((round) => round.games.length > 0)
  if (!hasAnyGame) {
    tournament.participations.forEach(({ user, score, tie_break }) => {
      const p = players.find((x) => x.user_id === user.user_id)
      if (!p) return
      p.score = score ?? 0
      p.tieBreak = tie_break ?? 0
    })
  }

  // 5) sorteren: score, dan aantal partijen (minder = beter), dan tie-break, dan rating (hoger = beter).
  // Zwitsers (Bhlz-W): enkel punten → Bhlz-W → rating, zonder aantal partijen.
  // Herfst: punten → Bhlz-W → overwinningen → startrating (criteria uit Sevilla).
  const sortOnGamesPlayed = !sevillaBhlz
  const sortOnWins = usesWinsTieBreak(tournament)
  players.sort((a, b) => {
    // Eerste criterium: Punten (hoog naar laag)
    if (b.score !== a.score) {
      return b.score - a.score
    }

    // Tweede criterium: Aantal partijen (LAAG naar HOOG - minder partijen = beter)
    if (sortOnGamesPlayed && a.gamesPlayed !== b.gamesPlayed) {
      return a.gamesPlayed - b.gamesPlayed
    }

    // Derde criterium: Tie-break (Bhlz-W/SB-score) (hoog naar laag)
    if (b.tieBreak !== a.tieBreak) {
      return b.tieBreak - a.tieBreak
    }

    // Herfst: aantal overwinningen (hoog naar laag)
    if (sortOnWins && b.wins !== a.wins) {
      return b.wins - a.wins
    }

    // Laatste criterium: Rating (HOOG naar LAAG - hogere rating = beter)
    const ratingA = a.schaakrating_elo || 0
    const ratingB = b.schaakrating_elo || 0
    return ratingB - ratingA
  })

  return players
}
