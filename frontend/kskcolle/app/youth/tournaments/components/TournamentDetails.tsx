"use client"

import { useParams } from "next/navigation"
import useSWR from "swr"
import RoundPairings from "./RoundPairings"
import StandingsWithModal from "./Standings"
import { getById, getAll, getAllTournamentRounds, undoPostponeGame } from "../../../api/index"
import { tournamentDetailKey, tournamentRoundsKey } from "@/lib/swrTournamentKeys"
import { DEFAULT_SWR_OPTIONS } from "@/lib/swrConfig"
import { format, isSameDay, parseISO } from "date-fns"
import { Calendar, Trophy, Users, ChevronLeft, ChevronRight, X } from "lucide-react"
import { useState, useEffect, useMemo } from "react"
import { sortYouthClasses } from "./youthClasses"
import MobilePairingList from "@/app/components/MobilePairingList"
import CrossTable from "@/app/toernooien/components/CrossTable"
import {
  pairingResultBadgeClass,
  pairingResultBadgeText,
} from "@/lib/gameResultDisplay"

type Game = {
  game_id: number
  result: string | null
  speler1: { user_id: number; voornaam: string; achternaam: string }
  speler2: { user_id: number; voornaam: string; achternaam: string } | null
  uitgestelde_datum?: string | null
}

type Round = {
  round_id: number | null
  ronde_nummer: number
  games: Game[]
  ronde_datum?: string | null
  startuur?: string
  type: "REGULAR" | "MAKEUP"
  label?: string | null
  is_sevilla_imported?: boolean
}

type MakeupDay = {
  id: number
  tournament_id: number
  round_after: number
  date: string
  label: string | null
}

type Tournament = {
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
    }
  }>
  rounds: Round[]
  is_sevilla_imported?: boolean
  class_name?: string | null
}

export default function TournamentDetails() {
  const { id } = useParams()
  const urlTournamentId = Number(id)
  // Gekozen reeks (bv. "Stap 3+" of "Stap 1+2"); standaard het toernooi uit de URL
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null)
  const tournamentId = selectedClassId ?? urlTournamentId
  const [currentIndex, setCurrentIndex] = useState(0)
  const [timeline, setTimeline] = useState<
    ({ kind: "round"; round: Round } | { kind: "makeup"; day: MakeupDay; games: Game[] })[]
  >([])
  const [activeTab, setActiveTab] = useState<'rounds' | 'standings' | 'crosstable'>('rounds')

  // 1) Tournament data fetching
  const {
    data: tournament,
    error: tournamentError,
    isLoading: tournamentLoading,
  } = useSWR<Tournament>(
    tournamentId ? tournamentDetailKey(tournamentId) : null,
    () => getById(`tournament/${tournamentId}`),
    DEFAULT_SWR_OPTIONS,
  )

  // 2) All tournament rounds fetching (includes makeup days)
  const { data: allRounds = [], error: roundsError } = useSWR<Round[]>(
    tournamentId ? tournamentRoundsKey(tournamentId) : null,
    () => getAllTournamentRounds(tournamentId),
    DEFAULT_SWR_OPTIONS,
  )

  // Reeksen van hetzelfde jeugdtoernooi (zelfde naam), actief én gearchiveerd
  const { data: activeYouthTournaments } = useSWR<Tournament[]>(
    "tournament?active=true&is_youth=true",
    getAll,
    DEFAULT_SWR_OPTIONS,
  )
  const { data: archivedYouthTournaments } = useSWR<Tournament[]>(
    "tournament?active=false&is_youth=true",
    getAll,
    DEFAULT_SWR_OPTIONS,
  )
  const tournamentClasses = useMemo(() => {
    if (!tournament) return []
    const sameName = [...(activeYouthTournaments ?? []), ...(archivedYouthTournaments ?? [])].filter(
      (t) => t.naam === tournament.naam,
    )
    const unique = Array.from(new Map(sameName.map((t) => [t.tournament_id, t])).values())
    return unique.length > 1 ? sortYouthClasses(unique) : []
  }, [tournament, activeYouthTournaments, archivedYouthTournaments])

  // Build timeline when data is available
  useEffect(() => {
    if (tournament && allRounds) {
      const rounds: Round[] = tournament.rounds || []

      type Entry = { kind: "round"; round: Round } | { kind: "makeup"; day: any; games: Game[] }
      const newTimeline: Entry[] = []

      // Sort all rounds by date first, then by ronde_nummer
      const sortedRounds = [...allRounds].sort((a, b) => {
        // First sort by date
        const dateA = new Date(a.ronde_datum).getTime()
        const dateB = new Date(b.ronde_datum).getTime()
        if (dateA !== dateB) {
          return dateA - dateB
        }
        // If dates are equal, sort by ronde_nummer
        return a.ronde_nummer - b.ronde_nummer
      })

      let makeupDayCounter = 1

      // Add all rounds (both REGULAR and MAKEUP) to timeline in chronological order
      for (const round of sortedRounds) {
        if (round.type === 'REGULAR') {
          // Normale speeldag: toon alle partijen; uitgestelde partijen met label "Uitgesteld"
          const found = rounds.find(
            (x) => (round.round_id != null && x.round_id === round.round_id) ||
              (x.ronde_nummer === round.ronde_nummer && x.type === 'REGULAR')
          )
          newTimeline.push({
            kind: "round",
            round: {
              ...found,
              round_id: round.round_id ?? found?.round_id ?? null,
              ronde_nummer: round.ronde_nummer,
              games: round.games ?? [],
              ronde_datum: round.ronde_datum ?? found?.ronde_datum,
              startuur: round.startuur ?? found?.startuur,
              type: "REGULAR",
              label: round.label ?? found?.label,
              is_sevilla_imported: round.is_sevilla_imported ?? found?.is_sevilla_imported,
            },
          })
        } else if (round.type === 'MAKEUP') {
          // Inhaaldag: alleen partijen die naar deze inhaaldag zijn uitgesteld
          newTimeline.push({
            kind: "makeup",
            day: { ...round, makeupDayNumber: makeupDayCounter },
            games: round.games || [],
          })
          makeupDayCounter++
        }
      }

      setTimeline(newTimeline)
    }
  }, [tournament, allRounds])

  // Set default round (next upcoming round based on date)
  useEffect(() => {
    if (timeline.length > 0) {
      const today = new Date()
      today.setHours(0, 0, 0, 0) // Reset time to start of day
      
      let defaultIndex = 0
      let foundUpcoming = false

      // Find the next upcoming round (today or future)
      for (let i = 0; i < timeline.length; i++) {
        const entry = timeline[i]
        let roundDate: Date | null = null

        if (entry.kind === "round" && entry.round.ronde_datum) {
          roundDate = new Date(entry.round.ronde_datum)
        } else if (entry.kind === "makeup" && entry.day.date) {
          roundDate = new Date(entry.day.date)
        }

        if (roundDate) {
          roundDate.setHours(0, 0, 0, 0) // Reset time to start of day
          
          // If this round is today or in the future, select it
          if (roundDate >= today) {
            defaultIndex = i
            foundUpcoming = true
            break
          }
        }
      }

      // If no upcoming round found, show the last round
      if (!foundUpcoming) {
        defaultIndex = timeline.length - 1
      }

      setCurrentIndex(defaultIndex)
    }
  }, [timeline])

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : timeline.length - 1))
  }

  const goToNext = () => {
    setCurrentIndex((prev) => (prev < timeline.length - 1 ? prev + 1 : 0))
  }

  const isRoundRobin = tournament?.type === "ROUND_ROBIN"
  useEffect(() => {
    if (!isRoundRobin && activeTab === 'crosstable') setActiveTab('rounds')
  }, [isRoundRobin, activeTab])

  const currentEntry = timeline[currentIndex]
  const rounds: Round[] = (tournament?.rounds || []).map(round => ({
    ...round,
    type: round.type || "REGULAR" as "REGULAR" | "MAKEUP"
  }))

  // Loading state
  if (tournamentLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100 flex items-center justify-center">
        <div className="bg-surface rounded-lg shadow-md p-6 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-mainAccent mx-auto mb-3"></div>
          <p className="text-gray-600 text-sm">Toernooi laden...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (tournamentError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100 flex items-center justify-center">
        <div className="bg-surface rounded-lg shadow-md p-6 text-center">
          <Trophy className="h-9 w-9 text-red-500 mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-gray-800 mb-1.5">Fout bij laden</h2>
          <p className="text-gray-600 text-sm">Het toernooi kon niet worden geladen.</p>
        </div>
      </div>
    )
  }

  // No tournament found
  if (!tournament) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100 flex items-center justify-center">
        <div className="bg-surface rounded-lg shadow-md p-6 text-center">
          <Trophy className="h-9 w-9 text-gray-400 mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-gray-800 mb-1.5">Toernooi niet gevonden</h2>
          <p className="text-gray-600 text-sm">Het opgevraagde toernooi bestaat niet.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100">
      {/* Header */}
      <div className="bg-surface shadow-sm border-b border-neutral-200">
        <div className="max-w-[90rem] mx-auto px-3 sm:px-8 lg:px-12 py-3">
          <div className="flex items-center gap-2">
            <div className="bg-mainAccent/10 p-1.5 rounded-lg">
              <Trophy className="h-5 w-5 text-mainAccent" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-textColor">
                {tournament.naam}
                {tournament.class_name && (
                  <span className="ml-2 text-base font-medium text-mainAccent">
                    ({tournament.class_name})
                  </span>
                )}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-gray-600">
                <div className="flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  <span>{tournament.participations?.length || 0} spelers</span>
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>{tournament.rondes} rondes</span>
                </div>
                <div className="px-1.5 py-0.5 bg-mainAccent/10 text-mainAccent rounded-full text-xs font-medium">
                  {tournament.type === "ROUND_ROBIN" ? "Round robin" : "Zwitsers"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reeks-tabs */}
      {tournamentClasses.length > 1 && (
        <div className="bg-surface border-b border-neutral-200">
          <div className="max-w-[90rem] mx-auto px-3 sm:px-8 lg:px-12 py-2 flex flex-wrap gap-2">
            {tournamentClasses.map((tournamentClass) => (
              <button
                key={tournamentClass.tournament_id}
                onClick={() => {
                  // De tijdlijn wordt opnieuw opgebouwd zodra de data van de reeks binnen is;
                  // de actieve reeks opnieuw aanklikken mag hem niet leegmaken.
                  if (tournamentClass.tournament_id === tournamentId) return
                  setSelectedClassId(tournamentClass.tournament_id)
                  setTimeline([])
                  setCurrentIndex(0)
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  tournamentClass.tournament_id === tournamentId
                    ? "bg-mainAccent text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {tournamentClass.class_name || "Hoofdtoernooi"}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Tabs - Only visible on mobile */}
      <div className="xl:hidden bg-surface border-b border-neutral-200 sticky top-0 z-10">
        <div className="max-w-[90rem] mx-auto px-3 sm:px-6">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveTab('rounds')}
              className={`flex-1 py-3 text-sm font-semibold transition-colors border-b-2 ${
                activeTab === 'rounds'
                  ? 'text-mainAccent border-mainAccent'
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Calendar className="h-4 w-4" />
                Rondes
              </div>
            </button>
            <button
              onClick={() => setActiveTab('standings')}
              className={`flex-1 py-3 text-sm font-semibold transition-colors border-b-2 ${
                activeTab === 'standings'
                  ? 'text-mainAccent border-mainAccent'
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Trophy className="h-4 w-4" />
                Stand
              </div>
            </button>
            {isRoundRobin && (
              <button
                onClick={() => setActiveTab('crosstable')}
                className={`flex-1 py-3 text-sm font-semibold transition-colors border-b-2 ${
                  activeTab === 'crosstable'
                    ? 'text-mainAccent border-mainAccent'
                    : 'text-gray-500 border-transparent hover:text-gray-700'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <Users className="h-4 w-4" />
                  Kruistabel
                </div>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[90rem] mx-auto px-3 sm:px-8 lg:px-12 py-4">
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
          {/* Rounds & Makeup Days with Navigation */}
          <div className={`xl:col-span-2 ${activeTab === 'rounds' ? 'block' : 'hidden xl:block'}`}>
            <div className="bg-surface rounded-lg shadow-md overflow-hidden">
              <div className="bg-gradient-to-r from-mainAccent to-mainAccentDark px-2 py-1.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Rondes & Inhaaldagen
                  </h2>

                  {/* Navigation Controls */}
                  {timeline.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={goToPrevious}
                        className="p-1 rounded-lg bg-white/20 hover:bg-white/30 transition-colors text-white"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <div className="px-2 py-1 bg-white/20 rounded-lg text-white font-medium min-w-[90px] text-center text-xs">
                        {currentEntry?.kind === "round"
                          ? `Ronde ${currentEntry.round.ronde_nummer}`
                          : `Inhaaldag ${currentEntry?.day.label}`}
                      </div>
                      <button
                        onClick={goToNext}
                        className="p-1 rounded-lg bg-white/20 hover:bg-white/30 transition-colors text-white"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Round Indicators */}
                {timeline.length > 1 && (
                  <div className="flex items-center gap-1 mt-2 overflow-x-auto pb-0.5">
                    {timeline.map((entry, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentIndex(index)}
                        className={`flex-shrink-0 px-1.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                          index === currentIndex
                            ? "bg-surface text-mainAccent"
                            : "bg-white/20 text-white hover:bg-white/30"
                        }`}
                      >
                        {entry.kind === "round" ? `R${entry.round.ronde_nummer}` : `I${entry.day.id}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Current Round/Makeup Day Content */}
              <div className="p-2">
                {currentEntry ? (
                  currentEntry.kind === "round" ? (
                    <RoundPairings
                      round={currentEntry.round}
                      tournament={tournament}
                      allRounds={tournament?.rounds || []}
                    />
                  ) : (
                    <MakeupPairings day={currentEntry.day} games={currentEntry.games} />
                  )
                ) : (
                  <div className="text-center py-6">
                    <Calendar className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                    <p className="text-gray-500 text-sm">Geen rondes beschikbaar</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Standings */}
          <div className={`xl:col-span-1 ${activeTab === 'standings' ? 'block' : 'hidden xl:block'}`}>
            <div className="bg-surface rounded-lg shadow-md overflow-hidden sticky top-4">
              <div className="bg-gradient-to-r from-mainAccent to-mainAccentDark px-3 py-2">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Trophy className="h-4 w-4" />
                  Stand
                </h2>
              </div>
              <div className="p-3">
                <StandingsWithModal tournament={tournament} rounds={allRounds} />
              </div>
            </div>
          </div>
        </div>

        {/* Kruistabel bij gesloten (round robin) reeksen, zoals bij de lentecompetitie */}
        {isRoundRobin && (
          <div className={`mt-3 ${activeTab === 'crosstable' ? 'block' : 'hidden xl:block'}`}>
            <div className="bg-surface rounded-lg shadow-md overflow-hidden">
              <div className="bg-gradient-to-r from-mainAccent to-mainAccentDark px-2 py-1.5">
                <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Kruistabel
                </h2>
              </div>
              <div className="p-2 pl-0">
                <CrossTable tournament={tournament} rounds={allRounds} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Component to show a makeup day + associated games
function MakeupPairings({ day, games, currentUser }: { day: MakeupDay; games: Game[]; currentUser?: any }) {
  const createUrlFriendlyName = (voornaam: string, achternaam: string) => {
    return `${voornaam.toLowerCase()}_${achternaam.toLowerCase()}`.replace(/\s+/g, "_")
  }

  // Check if current user is involved in a game
  const isUserInvolvedInGame = (game: any) => {
    if (!currentUser) return false
    return game.speler1?.user_id === currentUser.user_id || 
           game.speler2?.user_id === currentUser.user_id
  }

  const handleUndoPostpone = async (gameId: number) => {
    if (!confirm('Weet je zeker dat je het uitstel ongedaan wilt maken? De game wordt teruggeplaatst naar de originele ronde.')) {
      return;
    }

    try {
      const result = await undoPostponeGame('', { arg: { game_id: gameId } });
      alert(result.message);
      
      // Refresh the page to show updated data
      window.location.reload();
    } catch (error: any) {
      console.error('Failed to undo postpone game:', error);
      const errorMessage = error?.response?.data?.message || error?.message || 'Kon uitstel niet ongedaan maken';
      alert(`Fout: ${errorMessage}`);
    }
  }

  return (
    <div>
      <div className="mb-3">
        <h3 className="text-lg font-bold text-textColor mb-1.5 flex items-center gap-1.5">
          <div className="bg-mainAccent text-white rounded-full w-5 h-5 flex items-center justify-center text-[0.7em] font-bold">
            I
          </div>
          Inhaaldag {day.label}
        </h3>
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 text-xs text-gray-600">
          <p>
            {games.length} partijen
          </p>
          {(day.date || (day as any).ronde_datum) && (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <span>{format(parseISO((day.date || (day as any).ronde_datum) as string), "dd-MM-yyyy")}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {games.length === 0 ? (
        <div className="text-center py-6">
          <div className="bg-mainAccent/10 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-2">
            <Calendar className="h-6 w-6 text-mainAccent" />
          </div>
          <h4 className="text-sm font-semibold text-gray-700 mb-1.5">Geen uitgestelde partijen</h4>
          <p className="text-gray-500 text-sm">Er zijn geen partijen uitgesteld naar deze inhaaldag.</p>
        </div>
      ) : (
        <>
        <MobilePairingList
          className="sm:hidden"
          games={games}
          getScore={null}
          emptyLabel="Nog te spelen"
          renderAction={(g) =>
            isUserInvolvedInGame(g) && (
              <button
                onClick={() => handleUndoPostpone(g.game_id)}
                className="-mr-1 shrink-0 p-1 text-red-600 hover:text-red-800 hover:bg-red-100 rounded-full transition-colors"
                title="Uitstel ongedaan maken"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )
          }
        />
        <div className="hidden sm:block bg-surface rounded-lg border border-neutral-200 shadow-sm overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gradient-to-r from-mainAccent to-mainAccentDark text-white">
                <th className="px-2 py-1 text-left font-semibold text-sm">Wit</th>
                <th className="px-2 py-1 text-center font-semibold w-8"></th>
                <th className="px-2 py-1 text-left font-semibold text-sm">Zwart</th>
                <th className="px-2 py-1 text-center font-semibold text-sm">Uitslag</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g, idx) => (
                <tr
                  key={g.game_id}
                  className={`border-b border-neutral-100 ${
                    idx % 2 === 0 ? "bg-surface" : "bg-neutral-50/50"
                  } hover:bg-mainAccent/5 transition-colors`}
                >
                  <td className="px-2 py-1">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-white text-zinc-800 border-2 border-zinc-300 rounded-full flex items-center justify-center text-xs font-bold">
                        W
                      </div>
                      <span className="font-medium text-gray-800 text-sm">
                        {g.speler1.voornaam} {g.speler1.achternaam}
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-1 text-center">
                    <ChevronRight className="h-3 w-3 text-gray-400 mx-auto" />
                  </td>
                  <td className="px-2 py-1">
                    {g.speler2 ? (
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-zinc-800 border-2 border-zinc-600 rounded-full flex items-center justify-center text-xs font-bold text-white">
                          Z
                        </div>
                        <span className="font-medium text-gray-800 text-sm">
                          {g.speler2.voornaam} {g.speler2.achternaam}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-gray-600 italic">
                        <div className="w-6 h-6 bg-gray-200 border-2 border-gray-300 rounded-full flex items-center justify-center text-xs">
                          -
                        </div>
                        <span className="text-sm">Bye</span>
                      </div>
                    )}
                  </td>
                  <td className="px-2 py-1 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${pairingResultBadgeClass(
                          g.result,
                          g.uitgestelde_datum,
                        )}`}
                      >
                        {pairingResultBadgeText(
                          g.result,
                          g.uitgestelde_datum,
                          "Nog te spelen",
                        )}
                      </span>
                      {isUserInvolvedInGame(g) && (
                        <button
                          onClick={() => handleUndoPostpone(g.game_id)}
                          className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-100 rounded-full transition-colors"
                          title="Uitstel ongedaan maken"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  )
}
