"use client"

import Link from "next/link"
import { Trophy, Medal, Award, User, X, Calendar } from "lucide-react"
import { useState } from "react"
import { normalizedResultForDisplay } from "@/lib/gameResultDisplay"
import { collectTieBreakGames } from "@/lib/collectTieBreakGames"
import { sevillaBuchholz, isAbsenceRow } from "@/lib/sevillaBuchholz"
import {
  countsAsSpeeldagPartij,
  isDecidedGameWithOpponentResult,
  isDrawResult,
  normalizeResultFlat,
} from "@/lib/countsAsSpeeldagPartij"

interface StandingsProps {
  tournament: {
    tournament_id: number
    naam: string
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
    round_id: number | null
    ronde_nummer: number
    type: 'REGULAR' | 'MAKEUP'
    games: Array<{
      game_id: number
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
}

const createUrlFriendlyName = (voornaam: string, achternaam: string) =>
  `${voornaam.toLowerCase()}_${achternaam.toLowerCase()}`.replace(/\s+/g, "_")

export default function Standings({ tournament, rounds }: StandingsProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerScore | null>(null)
  const playerScores = calculateStandings(tournament, rounds)
  
  
  // Find player with biggest rating gain
  const maxRatingGain = Math.max(...playerScores.map(p => p.ratingDifference || 0))

  const getPositionIcon = (position: number) => {
    switch (position) {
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
    switch (position) {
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
        })
      } else {
        // Player had a bye - BYE gives 0.5 points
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
      {/* Mobile Layout */}
      <div className="block sm:hidden">
        <div className="space-y-2">
          {playerScores.map((player, idx) => {
            const position = idx + 1
            const isTop = position <= 3
            const isBiggestRatingGain = player.ratingDifference === maxRatingGain && maxRatingGain > 0

            return (
              <div
                key={player.user_id}
                className={`rounded-lg border p-3 ${
                  isTop
                    ? "bg-gradient-to-r from-mainAccent/5 to-mainAccentDark/5 border-mainAccent/20"
                    : "bg-surface border-gray-200"
                }`}
                onClick={() => setSelectedPlayer(player)}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={getPositionStyle(position)}>{getPositionIcon(position)}</div>
                    <div className="font-semibold text-textColor text-sm">
                      {player.voornaam} {player.achternaam}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-lg font-bold ${isTop ? "text-mainAccent" : "text-textColor"}`}>
                      {player.score}
                    </div>
                    <div className="text-xs text-gray-500">
                      {tournament.type === "SWISS" ? "Bhlz-W" : "SB"}: {player.tieBreak.toFixed(1)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-gray-600">
                  <div className="flex items-center gap-4">
                    {!tournament.is_youth && tournament.rating_enabled !== false && (
                      <div className="flex items-center gap-1">
                        <span>Elio: {player.schaakrating_elo || '-'}</span>
                        {player.ratingDifference !== null && player.ratingDifference !== undefined && (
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
                    <div className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      <span>{player.gamesPlayed} partijen</span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Desktop Layout */}
      <div className="hidden sm:block">
        {/* Headers */}
        <div className="bg-gray-50 border border-gray-200 rounded-t-lg px-2 py-1">
          <div className="flex items-center gap-1.5">
            <div className="w-6 text-center text-xs font-semibold text-gray-600">#</div>
            <div className="flex-1 text-xs font-semibold text-gray-600">Naam</div>
            {!tournament.is_youth && tournament.rating_enabled !== false && (
              <div className="w-20 text-center text-xs font-semibold text-gray-600">ELO</div>
            )}
            <div className="w-12 text-center text-xs font-semibold text-gray-600">Partijen</div>
            <div className="w-10 text-center text-xs font-semibold text-gray-600">Punten</div>
            <div className="w-16 text-center text-xs font-semibold text-gray-600">
              {tournament.type === "SWISS" ? "Bhlz-W" : "SB"}
            </div>
          </div>
        </div>

        {/* Standings */}
        <div className="space-y-0.5 border-l border-r border-b border-gray-200 rounded-b-lg overflow-hidden">
          {playerScores.map((player, idx) => {
            const position = idx + 1
            const isTop = position <= 3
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
                <div className="px-2 py-1 flex items-center gap-1.5">
                  {/* Position */}
                  <div className="w-6 flex justify-center">
                    <div className={getPositionStyle(position)}>{getPositionIcon(position)}</div>
                  </div>

                  {/* Player Name */}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-textColor group-hover:text-mainAccent transition-colors text-xs">
                      {player.voornaam} {player.achternaam}
                    </div>
                  </div>

                  {/* ELO with Rating Difference */}
                  {!tournament.is_youth && tournament.rating_enabled !== false && (
                    <div className="w-20 text-center text-xs font-medium text-gray-700 flex items-center justify-center gap-1">
                      <span>{player.schaakrating_elo || '-'}</span>
                      {player.ratingDifference !== null && player.ratingDifference !== undefined && (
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

                  {/* Games Played */}
                  <div className="w-12 text-center text-xs text-gray-600 flex items-center justify-center gap-0.5">
                    <User className="h-3 w-3" />
                    {player.gamesPlayed}
                  </div>

                  {/* Score */}
                  <div className="w-10 text-center">
                    <div className={`text-sm font-bold ${isTop ? "text-mainAccent" : "text-textColor"}`}>
                      {player.score}
                    </div>
                  </div>

                  {/* Tie-break */}
                  <div className="w-16 text-center text-xs text-gray-500">
                    {tournament.type === "SWISS" ? (
                      <span>{player.tieBreak.toFixed(1)}</span>
                    ) : (
                      <span>{player.tieBreak.toFixed(1)}</span>
                    )}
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
            <div className="bg-gradient-to-r from-mainAccent/10 to-mainAccentDark/10 border-b border-mainAccent/20 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-mainAccent/20 rounded-full flex items-center justify-center">
                  <User className="h-5 w-5 text-mainAccent" />
                </div>
                <div>
                  <Link
                    href={`/profile/${createUrlFriendlyName(selectedPlayer.voornaam, selectedPlayer.achternaam)}`}
                    className="text-lg font-semibold text-textColor hover:text-mainAccent transition-colors"
                  >
                    {selectedPlayer.voornaam} {selectedPlayer.achternaam}{selectedPlayer.schaakrating_elo ? ` (${selectedPlayer.schaakrating_elo})` : ''}
                  </Link>
                  <p className="text-sm text-gray-600">Toernooi geschiedenis</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPlayer(null)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            {/* Stats Summary */}
            <div className="p-4 border-b border-gray-200">
              <div className={`grid gap-4 ${selectedPlayer.ratingDifference !== null && selectedPlayer.ratingDifference !== undefined ? 'grid-cols-4' : 'grid-cols-3'}`}>
                <div className="text-center">
                  <div className="text-2xl font-bold text-mainAccent">{selectedPlayer.score}</div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Totaal Punten</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-textColor">{selectedPlayer.gamesPlayed}</div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Partijen</div>
                </div>
                {selectedPlayer.ratingDifference !== null && selectedPlayer.ratingDifference !== undefined && (
                  <div className="text-center">
                    <div className={`text-2xl font-bold ${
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
                  <div className="text-2xl font-bold text-textColor">{selectedPlayer.tieBreak.toFixed(2)}</div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">
                    {tournament.type === "SWISS" ? "Bh-W" : "SB"}
                  </div>
                </div>
              </div>
            </div>

            {/* Games History */}
            <div className="p-4 max-h-96 overflow-y-auto">
              <h3 className="font-semibold text-textColor mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Partijen per ronde
              </h3>
              <div className="space-y-2">
                {getPlayerHistory(selectedPlayer.user_id).map((game, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-mainAccent/20 rounded-full flex items-center justify-center text-sm font-semibold text-mainAccent">
                        R{game.round}
                      </div>
                      <div>
                        {game.opponent && game.opponent !== "Abs with msg" && game.opponent !== "Tegenstander onbekend" ? (
                          <Link
                            href={`/profile/${createUrlFriendlyName(game.opponent.split(' ')[0], game.opponent.split(' ').slice(1).join(' '))}`}
                            className="font-medium text-sm text-textColor hover:text-mainAccent transition-colors"
                          >
                            {game.opponent}{game.opponentRating ? ` (${game.opponentRating})` : ''}
                          </Link>
                        ) : (
                          <div className="font-medium text-sm text-textColor">
                            {game.opponent || "Bye"}
                          </div>
                        )}
                        {game.color && (
                          <div className="text-xs text-gray-500">{game.color === "white" ? "Wit" : "Zwart"}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getResultColor(game.score, game.result)}`}>
                        {game.result ? getResultDisplay(game.result, game.score) : (game.isRealBye ? "Bye" : "Nog te spelen")}
                      </span>
                      <div className="text-lg font-bold text-textColor min-w-[2rem] text-center">{game.score}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-200 bg-gray-50">
              <div className="flex justify-between items-center">
                <Link
                  href={`/profile/${createUrlFriendlyName(selectedPlayer.voornaam, selectedPlayer.achternaam)}`}
                  className="text-sm text-mainAccent hover:text-mainAccentDark transition-colors font-medium"
                >
                  Bekijk volledig profiel →
                </Link>
                <button
                  onClick={() => setSelectedPlayer(null)}
                  className="px-4 py-2 bg-mainAccent text-white rounded-lg hover:bg-mainAccentDark transition-colors text-sm font-medium"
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

function calculateStandings(tournament: StandingsProps["tournament"], rounds: StandingsProps["rounds"]): PlayerScore[] {
  // 1) init
  // Use scores from participation table (Sevilla scores) for Buchholz calculation
  const scoreMap: Record<number, number> = {}
  const calculatedScoreMap: Record<number, number> = {} // For display purposes
  const gamesPlayed: Record<number, number> = {}
  const buchholzList: Record<number, number[]> = {}
  const sbMap: Record<number, number> = {}

  // Initialize with scores from participation table (Sevilla scores)
  // Separate list for worst calculation (excludes forfeits)
  const buchholzListForWorst: Record<number, number[]> = {}
  tournament.participations.forEach(({ user, score }) => {
    scoreMap[user.user_id] = score ?? 0 // Use Sevilla score for Buchholz
    calculatedScoreMap[user.user_id] = 0 // Calculate for display
    gamesPlayed[user.user_id] = 0
    buchholzList[user.user_id] = []
    buchholzListForWorst[user.user_id] = [] // For worst calculation (excludes forfeits)
    sbMap[user.user_id] = 0
  })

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
          } else if (eff.startsWith("0-1") && p2) {
            calculatedScoreMap[p2] += 1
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
      tournament.participations.forEach(({ user }) => {
        if (!playersWhoPlayed.has(user.user_id)) {
          calculatedScoreMap[user.user_id] += 0.5
          // Note: BYE doesn't count as a played game, so gamesPlayed stays the same
        }
      })
    }
  })

  // 3) buchholzList (Bhlz-W) & sbMap (only for regular rounds)
  rounds.forEach(({ games, type: roundType }) => {
    const isMakeupRound = roundType === 'MAKEUP'
    if (isMakeupRound) return // Skip makeup rounds
    games.forEach(({ speler1, speler2, result, uitgestelde_datum }) => {
      const p1 = speler1.user_id
      const p2 = speler2?.user_id ?? null

      const eff = normalizedResultForDisplay(result, uitgestelde_datum)
      // Skip games that are not played (absences, postponed, etc.)
      // IMPORTANT: Forfeits DO count for tie-breaks, only absences don't
      if (!isPlayedGame(eff)) return;

      // Skip BYE games (no opponent) - they should not count in Buchholz
      if (p2 == null) return;

      // Bhlz-W: volledige score van tegenstander (use Sevilla score from scoreMap)
      // INCLUDE forfeit games in Buchholz calculation (matches Sevilla Bhlz)
      // scoreMap contains the Sevilla scores from participation table
      buchholzList[p1].push(scoreMap[p2])
      buchholzList[p2].push(scoreMap[p1])
      
      // For Buchholz-worst: Use ALL games (including forfeits) for worst calculation
      // Buchholz-worst = Buchholz (includes forfeits) minus laagste opponent-score (from ALL games)
      // Standard definition: subtract the lowest opponent score from total Buchholz
      buchholzListForWorst[p1].push(scoreMap[p2])
      buchholzListForWorst[p2].push(scoreMap[p1])

      // SB-score (also use Sevilla scores)
      const flat = normalizeResultFlat(eff)
      if (flat.startsWith("1-0") && p2) {
        sbMap[p1] += scoreMap[p2]
      } else if (flat.startsWith("0-1") && p2) {
        sbMap[p2] += scoreMap[p1]
      } else if (isDrawResult(eff) && p2) {
        sbMap[p1] += scoreMap[p2] * 0.5
        sbMap[p2] += scoreMap[p1] * 0.5
      }
    })
  })

  // 3b) Zwitsers (Stap 3+): Buchholz-worst zoals Sevilla (niet-gespeelde rondes, AWM, bye, forfait)
  const sevillaBhlz = tournament.type === "SWISS"
    ? sevillaBuchholz(
        tournament.participations.map((p) => p.user.user_id),
        collectTieBreakGames(rounds as any, isPlayedGame, false, true),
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

    if (sevillaBhlz) {
      // Altijd herberekend: een in de DB bewaarde tie_break kan van een oudere berekening zijn
      tie = sevillaBhlz.get(id)?.buchholzWorst ?? 0
    } else if (participation?.tie_break !== null && participation?.tie_break !== undefined) {
      // Use the value from database (set by fix script)
      tie = participation.tie_break
    } else {
      // Fallback: calculate tie_break if not in database
      if (tournament.type === "SWISS") {
        // Buchholz-worst: Buchholz (includes forfeits) minus de laagste opponent-score (from ALL games)
        // Standard definition: subtract the lowest opponent score from total Buchholz
        const opps = buchholzList[id] // Full Buchholz (includes forfeits)
        const sum = opps.reduce((a, b) => a + b, 0)
        if (opps.length > 0) {
          // Find the worst opponent from ALL games (including forfeits)
          const worst = Math.min(...opps)
          tie = sum - worst
        } else {
          tie = 0
        }
      } else {
        tie = sbMap[id] ?? 0
      }
    }

    return {
      user_id: id,
      voornaam: "", // vullen we hieronder
      achternaam: "",
      score: s,
      gamesPlayed: gamesPlayed[id],
      tieBreak: tie,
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

  // 5) sorteren: zelfde volgorde als volwassen stand — score, minder partijen = beter, tie-break, hogere rating = beter
  // Zwitsers (Bhlz-W): punten → Bhlz-W → rating (hoger = beter); anders eerst minder partijen
  players.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score
    }
    if (!sevillaBhlz && a.gamesPlayed !== b.gamesPlayed) {
      return a.gamesPlayed - b.gamesPlayed
    }
    if (b.tieBreak !== a.tieBreak) {
      return b.tieBreak - a.tieBreak
    }
    const ratingA = a.schaakrating_elo || 0
    const ratingB = b.schaakrating_elo || 0
    return ratingB - ratingA
  })

  return players
}
