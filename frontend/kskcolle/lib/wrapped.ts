import type { GameWithRoundAndTournament } from "@/data/types"
import { normalizedResultForDisplay } from "./gameResultDisplay"
import { isForfeitResult, normalizeResultFlat } from "./countsAsSpeeldagPartij"
import { performanceRating, whiteScoreOfPlayedGame } from "./elio"

/* -------------------------------------------------------------------------- */
/*  Seizoens-Wrapped: een samenvatting van alles wat een speler in één        */
/*  clubseizoen speelde. Een seizoen loopt van 1 september (herfstcompetitie) */
/*  tot en met 31 augustus (zomertoernooi), alles daartussen inbegrepen.      */
/* -------------------------------------------------------------------------- */

/** Beginjaar van het seizoen waarin deze datum valt (september t.e.m. augustus). */
export function seasonStartYear(date: Date | string): number {
  const d = new Date(date)
  // Belgische maand: speeldagen staan rond middernacht Belgische tijd opgeslagen
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit" })
    .format(d)
    .split("-")
    .map(Number)
  return m >= 9 ? y : y - 1
}

export const seasonLabel = (startYear: number) => `${startYear}-${startYear + 1}`

/** "2025-2026" → 2025; ongeldig → null */
export function parseSeason(value: string | null | undefined): number | null {
  const m = value?.match(/^(\d{4})-(\d{4})$/)
  if (!m) return null
  const start = Number(m[1])
  return Number(m[2]) === start + 1 ? start : null
}

/** Is het seizoen nog bezig (31 augustus van het eindjaar nog niet voorbij)? */
export const isSeasonOngoing = (startYear: number, now = new Date()) => seasonStartYear(now) <= startYear

export type WrappedGame = {
  date: number
  tournamentId: number
  tournamentName: string
  className: string | null
  opponentId: number | null
  opponentName: string
  opponentRating: number | null
  myRating: number | null
  isWhite: boolean
  /** 1, ½ of 0 */
  score: number
}

export type WrappedTournament = {
  tournamentId: number
  name: string
  className: string | null
  category: "herfst" | "lente" | "blitz" | "zomer" | "jeugd" | "overige"
  games: number
  points: number
  rank: number | null
  shared: boolean
  players: number | null
  finished: boolean
  firstDate: number
}

export type WrappedOpponent = {
  id: number | null
  name: string
  games: number
  points: number
  wins: number
  draws: number
  losses: number
}

export type PersonaIcon = "swords" | "gauge" | "flame" | "handshake" | "moon" | "layers" | "shield" | "wall" | "crown"
export type Persona = { title: string; icon: PersonaIcon; description: string }

export type Wrapped = {
  season: number
  label: string
  ongoing: boolean
  games: WrappedGame[]
  totals: { games: number; wins: number; draws: number; losses: number; points: number; pct: number }
  forfeitWins: number
  evenings: number
  white: { games: number; points: number }
  black: { games: number; points: number }
  tournaments: WrappedTournament[]
  bestWin: (WrappedGame & { diff: number | null }) | null
  upsets: number
  longestWinStreak: number
  longestUnbeatenStreak: number
  opponents: { unique: number; mostPlayed: WrappedOpponent | null; victim: WrappedOpponent | null; nemesis: WrappedOpponent | null }
  performance: number | null
  elio: { start: number | null; end: number | null; delta: number | null; peak: number | null; history: Array<{ period: string; rating: number }> }
  blitz: { start: number | null; end: number | null; delta: number | null }
  busiestMonth: { month: string; games: number } | null
  /** Partijen per maand, september t.e.m. augustus */
  months: Array<{ label: string; games: number }>
  podiums: WrappedTournament[]
  persona: Persona
}

export type Placement = {
  tournament_id: number
  rank: number
  shared: boolean
  players: number
}

type RatingPoint = { period: string; rating: number; rating_change?: number | null }

const categoryOf = (naam: string, isYouth?: boolean): WrappedTournament["category"] => {
  const n = naam.toLowerCase()
  if (isYouth || n.includes("jeugd")) return "jeugd"
  if (n.includes("herfst")) return "herfst"
  if (n.includes("lente")) return "lente"
  if (n.includes("blitz") || n.includes("snelschaak")) return "blitz"
  if (n.includes("zomer")) return "zomer"
  return "overige"
}

const isTestTournament = (naam?: string) => !!naam?.includes("Board Order")

/** Seizoenen (beginjaren) waarin de speler minstens één partij met uitslag heeft, nieuwste eerst. */
export function seasonsWithGames(games: GameWithRoundAndTournament[]): number[] {
  const set = new Set<number>()
  for (const g of games) {
    if (isTestTournament(g.round?.tournament?.naam) || !g.round?.ronde_datum) continue
    if (whiteScoreOfPlayedGame(normalizedResultForDisplay(g.result, g.uitgestelde_datum)) === null) continue
    set.add(seasonStartYear(g.round.ronde_datum))
  }
  return [...set].sort((a, b) => b - a)
}

/** Standaardseizoen: het laatste afgelopen seizoen met partijen, anders het meest recente. */
export function defaultSeason(seasons: number[], now = new Date()): number | null {
  return seasons.find((s) => !isSeasonOngoing(s, now)) ?? seasons[0] ?? null
}

function persona(w: Omit<Wrapped, "persona">): Persona {
  const t = w.totals
  const drawRate = t.games ? t.draws / t.games : 0
  const whitePct = w.white.games ? w.white.points / w.white.games : 0
  const blackPct = w.black.games ? w.black.points / w.black.games : 0
  if (w.upsets >= 2)
    return { icon: "swords", title: "De Reuzendoder", description: `${w.upsets} keer won je van iemand die minstens 100 punten hoger stond. Niemand is veilig.` }
  if (t.games >= 8 && t.pct >= 75)
    return { icon: "gauge", title: "De Stoomwals", description: `${Math.round(t.pct)}% score. Je walste over de tegenstand heen.` }
  if (w.longestWinStreak >= 5)
    return { icon: "flame", title: "Niet te Stoppen", description: `${w.longestWinStreak} zeges op rij. Heet, heter, heetst.` }
  if (t.games >= 6 && drawRate >= 0.35)
    return { icon: "handshake", title: "De Vredestichter", description: `${t.draws} remises. Waarom winnen als je samen kan delen?` }
  if (w.black.games >= 4 && blackPct > whitePct + 0.15)
    return { icon: "moon", title: "De Zwarte Panter", description: "Met zwart scoorde je beter dan met wit. Gevaarlijk in de tegenaanval." }
  if (w.tournaments.length >= 4)
    return { icon: "layers", title: "De Alleseter", description: `${w.tournaments.length} toernooien. Herfst, lente, blitz, zomer: jij stond er altijd.` }
  if (t.games >= 25)
    return { icon: "shield", title: "De IJzeren Man", description: `${t.games} partijen. Elke speelavond paraat.` }
  if (w.longestUnbeatenStreak >= 6)
    return { icon: "wall", title: "De Muur", description: `${w.longestUnbeatenStreak} partijen op rij ongeslagen. Er raakte niemand door.` }
  return { icon: "crown", title: "De Strijder", description: "Elke partij een gevecht, elk punt verdiend." }
}

export function computeWrapped(
  allGames: GameWithRoundAndTournament[],
  playerId: number,
  season: number,
  extra: {
    placements?: Placement[]
    eloHistory?: RatingPoint[]
    blitzHistory?: RatingPoint[]
    now?: Date
  } = {},
): Wrapped | null {
  const unique = Array.from(new Map(allGames.map((g) => [g.game_id, g])).values())
  const inSeason = unique.filter(
    (g) =>
      g.round?.ronde_datum &&
      !isTestTournament(g.round.tournament?.naam) &&
      seasonStartYear(g.round.ronde_datum) === season,
  )

  const games: WrappedGame[] = []
  let forfeitWins = 0
  for (const g of inSeason) {
    const result = normalizedResultForDisplay(g.result, g.uitgestelde_datum)
    const isWhite = g.speler1_id === playerId
    if (g.speler2_id != null && result && isForfeitResult(result)) {
      const flat = normalizeResultFlat(result)
      if ((isWhite && flat.startsWith("1-0")) || (!isWhite && flat.startsWith("0-1"))) forfeitWins++
      continue
    }
    const whiteScore = whiteScoreOfPlayedGame(result)
    if (whiteScore === null || g.speler2_id == null) continue
    const oppRating = isWhite ? g.speler2_rating_at_time : g.speler1_rating_at_time
    const myRating = isWhite ? g.speler1_rating_at_time : g.speler2_rating_at_time
    games.push({
      date: new Date(g.round.ronde_datum).getTime(),
      tournamentId: g.round.tournament_id,
      tournamentName: g.round.tournament.naam,
      className: g.round.tournament.class_name ?? null,
      opponentId: isWhite ? g.speler2_id : g.speler1_id,
      opponentName: (isWhite ? g.speler2_naam : g.speler1_naam) ?? "Onbekend",
      opponentRating: oppRating && oppRating > 0 ? oppRating : null,
      myRating: myRating && myRating > 0 ? myRating : null,
      isWhite,
      score: isWhite ? whiteScore : 1 - whiteScore,
    })
  }
  if (games.length === 0) return null
  games.sort((a, b) => a.date - b.date)

  const wins = games.filter((g) => g.score === 1).length
  const draws = games.filter((g) => g.score === 0.5).length
  const losses = games.length - wins - draws
  const points = wins + draws / 2
  const totals = { games: games.length, wins, draws, losses, points, pct: (points / games.length) * 100 }

  const white = { games: 0, points: 0 }
  const black = { games: 0, points: 0 }
  for (const g of games) {
    const side = g.isWhite ? white : black
    side.games++
    side.points += g.score
  }

  const evenings = new Set(games.map((g) => new Date(g.date).toISOString().slice(0, 10))).size

  // Toernooien in volgorde van het seizoen
  const placementBy = new Map((extra.placements ?? []).map((p) => [p.tournament_id, p]))
  const tourMap = new Map<number, WrappedTournament>()
  for (const g of inSeason) {
    const t = g.round.tournament
    if (!tourMap.has(t.tournament_id)) {
      const p = placementBy.get(t.tournament_id)
      tourMap.set(t.tournament_id, {
        tournamentId: t.tournament_id,
        name: t.naam,
        className: t.class_name ?? null,
        category: categoryOf(t.naam, t.is_youth),
        games: 0,
        points: 0,
        rank: p?.rank ?? null,
        shared: p?.shared ?? false,
        players: p?.players ?? null,
        finished: t.finished ?? Boolean(p),
        firstDate: new Date(g.round.ronde_datum).getTime(),
      })
    }
    const entry = tourMap.get(t.tournament_id)!
    entry.firstDate = Math.min(entry.firstDate, new Date(g.round.ronde_datum).getTime())
  }
  for (const g of games) {
    const t = tourMap.get(g.tournamentId)
    if (t) {
      t.games++
      t.points += g.score
    }
  }
  const tournaments = [...tourMap.values()].filter((t) => t.games > 0).sort((a, b) => a.firstDate - b.firstDate)

  // Beste overwinning: hoogst gerate tegenstander die je klopte
  let bestWin: Wrapped["bestWin"] = null
  for (const g of games) {
    if (g.score !== 1 || g.opponentRating == null) continue
    if (!bestWin || g.opponentRating > (bestWin.opponentRating ?? 0)) {
      bestWin = { ...g, diff: g.myRating != null ? g.opponentRating - g.myRating : null }
    }
  }
  const upsets = games.filter(
    (g) => g.score === 1 && g.opponentRating != null && g.myRating != null && g.opponentRating - g.myRating >= 100,
  ).length

  // Reeksen
  let longestWinStreak = 0
  let longestUnbeatenStreak = 0
  let win = 0
  let unbeaten = 0
  for (const g of games) {
    win = g.score === 1 ? win + 1 : 0
    unbeaten = g.score > 0 ? unbeaten + 1 : 0
    longestWinStreak = Math.max(longestWinStreak, win)
    longestUnbeatenStreak = Math.max(longestUnbeatenStreak, unbeaten)
  }

  // Tegenstanders
  const oppMap = new Map<string, WrappedOpponent & { last: number }>()
  for (const g of games) {
    const key = g.opponentId != null ? String(g.opponentId) : g.opponentName
    const o = oppMap.get(key) ?? { id: g.opponentId, name: g.opponentName, games: 0, points: 0, wins: 0, draws: 0, losses: 0, last: 0 }
    o.games++
    o.points += g.score
    if (g.score === 1) o.wins++
    else if (g.score === 0.5) o.draws++
    else o.losses++
    o.last = Math.max(o.last, g.date)
    oppMap.set(key, o)
  }
  const opps = [...oppMap.values()]
  const pick = (score: (o: (typeof opps)[number]) => number, min: number) => {
    const best = [...opps].sort((a, b) => score(b) - score(a) || b.last - a.last)[0]
    if (!best || score(best) < min) return null
    const { last: _last, ...rest } = best
    return rest
  }
  const mostPlayed = pick((o) => o.games, 2)
  const victim = pick((o) => o.wins, 2)
  const nemesis = pick((o) => o.losses, 2)

  const rated = games.filter((g) => g.opponentRating != null)
  const performance =
    rated.length >= 3 ? performanceRating(rated.map((g) => g.opponentRating!), rated.reduce((s, g) => s + g.score, 0)) : null

  // Ratings: laatste stand vóór het seizoen tegenover de laatste stand in het seizoen
  const from = `${season}-09`
  const to = `${season + 1}-08`
  const ratingSpan = (history: RatingPoint[] | undefined) => {
    const sorted = [...(history ?? [])].sort((a, b) => a.period.localeCompare(b.period))
    const before = sorted.filter((p) => p.period < from).at(-1)
    const during = sorted.filter((p) => p.period >= from && p.period <= to)
    const end = during.at(-1)?.rating ?? null
    // Zonder punt vóór het seizoen: terugrekenen met de wijziging van het eerste punt, als die gekend is
    const first = during[0]
    const start = before?.rating ?? (first && first.rating_change != null ? first.rating - first.rating_change : null)
    return {
      start,
      end,
      delta: start != null && end != null ? end - start : null,
      peak: during.length ? Math.max(...during.map((p) => p.rating)) : null,
      history: [...(before ? [before] : []), ...during].map((p) => ({ period: p.period, rating: p.rating })),
    }
  }
  const elio = ratingSpan(extra.eloHistory)
  const blitzSpan = ratingSpan(extra.blitzHistory)

  // Drukste maand
  const months = new Map<string, number>()
  for (const g of games) {
    const m = new Intl.DateTimeFormat("nl-BE", { month: "long", timeZone: "Europe/Brussels" }).format(new Date(g.date))
    months.set(m, (months.get(m) ?? 0) + 1)
  }
  const busiest = [...months.entries()].sort((a, b) => b[1] - a[1])[0]
  const perMonth = Array.from({ length: 12 }, (_, i) => ({
    label: ["sep", "okt", "nov", "dec", "jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug"][i],
    games: 0,
  }))
  for (const g of games) {
    const m = Number(new Intl.DateTimeFormat("en-CA", { month: "2-digit", timeZone: "Europe/Brussels" }).format(new Date(g.date)))
    perMonth[(m + 3) % 12].games++
  }

  const base: Omit<Wrapped, "persona"> = {
    season,
    label: seasonLabel(season),
    ongoing: isSeasonOngoing(season, extra.now),
    games,
    totals,
    forfeitWins,
    evenings,
    white,
    black,
    tournaments,
    bestWin,
    upsets,
    longestWinStreak,
    longestUnbeatenStreak,
    opponents: { unique: opps.length, mostPlayed, victim, nemesis },
    performance,
    elio,
    blitz: { start: blitzSpan.start, end: blitzSpan.end, delta: blitzSpan.delta },
    busiestMonth: busiest ? { month: busiest[0], games: busiest[1] } : null,
    months: perMonth,
    podiums: tournaments.filter((t) => t.rank != null && t.rank <= 3),
  }
  return { ...base, persona: persona(base) }
}

/** 7,5 / 8 */
export const fmtPoints = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","))
