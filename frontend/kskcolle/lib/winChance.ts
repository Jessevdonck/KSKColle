import { expectedScore, whiteScoreOfPlayedGame } from "./elio"

/**
 * Voorspelling van een partij: winst wit / remise / winst zwart.
 *
 * Vertrekpunt is het Elio-verschil (Elo-formule). Daarop komen correcties in "Elio-punten":
 * - Witte kleur: wit scoort in de praktijk iets beter dan zwart.
 * - Vorm: scoorde een speler in dit toernooi beter of slechter dan zijn rating voorspelde?
 * - Onderlinge duels: scoort wit tegen deze tegenstander beter of slechter dan verwacht?
 * Elke correctie is begrensd en weegt minder door bij weinig partijen.
 *
 * De remisekans komt uit hoe vaak beide spelers remise spelen (naar een clubgemiddelde
 * getrokken bij weinig partijen) en wordt kleiner naarmate het krachtsverschil groter is.
 */

/** Compacte partij zoals /spel/voorspelling ze levert */
export interface VoorspellingPartij {
  game_id: number
  speler1_id: number
  speler2_id: number
  result: string | null
  datum: string | null
  tournament_id: number
  naam: string
  speler1_rating_at_time: number | null
  speler2_rating_at_time: number | null
}

export interface Factor {
  label: string
  /** Effect in Elio-punten, vanuit wit bekeken (+ = gunstig voor wit) */
  elio: number
  detail?: string
}

export interface Prediction {
  white: number
  draw: number
  black: number
  /** Verwachte score van wit (winst + ½ remise) */
  expected: number
  /** Verwachte score van wit enkel op basis van de Elio */
  eloOnly: number
  factors: Factor[]
}

const WIT_VOORDEEL = 30
const VORM_MAX = 80
const DUEL_MAX = 60
const CLUB_REMISE = 0.18

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
const isBlitz = (naam?: string | null) => {
  const n = (naam ?? "").toLowerCase()
  return n.includes("blitz") || n.includes("snelschaak")
}
const timeOf = (g: VoorspellingPartij) => new Date(g.datum ?? 0).getTime()

/** Een aan het bord gespeelde partij met de ratings van toen, vanuit `playerId` bekeken. */
interface Played {
  t: number
  tournamentId?: number
  opponentId: number
  score: number
  expected: number | null
}

function playedGames(
  games: VoorspellingPartij[],
  playerId: number,
  blitz: boolean,
  before: number,
  excludeGameId?: number,
): Played[] {
  const out: Played[] = []
  const seen = new Set<number>()
  for (const g of games) {
    if (g.game_id === excludeGameId || seen.has(g.game_id)) continue
    if (g.speler2_id == null) continue
    if (isBlitz(g.naam) !== blitz) continue
    const t = timeOf(g)
    if (!(t < before)) continue
    const whiteScore = whiteScoreOfPlayedGame(g.result)
    if (whiteScore === null) continue
    seen.add(g.game_id)
    const isWhite = g.speler1_id === playerId
    const own = isWhite ? g.speler1_rating_at_time : g.speler2_rating_at_time
    const opp = isWhite ? g.speler2_rating_at_time : g.speler1_rating_at_time
    out.push({
      t,
      tournamentId: g.tournament_id,
      opponentId: (isWhite ? g.speler2_id : g.speler1_id) as number,
      score: isWhite ? whiteScore : 1 - whiteScore,
      expected: own && opp ? expectedScore(own, opp) : null,
    })
  }
  return out.sort((a, b) => b.t - a.t)
}

/** Over-/onderprestatie t.o.v. de rating, in Elio-punten, begrensd en gewogen naar het aantal partijen. */
function surplus(games: Played[], scale: number, max: number, shrink: number): { elio: number; n: number; delta: number } {
  const rated = games.filter((g) => g.expected !== null)
  if (rated.length === 0) return { elio: 0, n: 0, delta: 0 }
  const delta = rated.reduce((s, g) => s + g.score - (g.expected as number), 0) / rated.length
  const weight = rated.length / (rated.length + shrink)
  return { elio: Math.round(clamp(scale * delta * weight, -max, max)), n: rated.length, delta }
}

function drawRate(games: Played[]): number {
  const recent = games.slice(0, 40)
  const n = recent.length
  const draws = recent.filter((g) => g.score === 0.5).length
  // Bij weinig partijen naar het clubgemiddelde trekken
  return (draws + CLUB_REMISE * 15) / (n + 15)
}

export function predictGame(input: {
  whiteId: number
  blackId: number
  whiteElo: number
  blackElo: number
  whiteName: string
  blackName: string
  whiteGames: VoorspellingPartij[]
  blackGames: VoorspellingPartij[]
  tournamentName?: string | null
  /** Vorm = de partijen van dit toernooi */
  tournamentId?: number
  /** Enkel partijen vóór dit moment tellen mee (bv. de speeldatum) */
  before?: number
  excludeGameId?: number
}): Prediction {
  const blitz = isBlitz(input.tournamentName)
  const before = input.before ?? Number.POSITIVE_INFINITY
  const white = playedGames(input.whiteGames, input.whiteId, blitz, before, input.excludeGameId)
  const black = playedGames(input.blackGames, input.blackId, blitz, before, input.excludeGameId)

  // Vorm: enkel de partijen van dit toernooi (vóór deze partij)
  const recent = (list: Played[]) =>
    input.tournamentId === undefined ? [] : list.filter((g) => g.tournamentId === input.tournamentId)

  const factors: Factor[] = [
    { label: "Elio-verschil", elio: input.whiteElo - input.blackElo, detail: `${input.whiteElo} – ${input.blackElo}` },
    { label: "Witte kleur", elio: WIT_VOORDEEL, detail: "wit scoort gemiddeld iets beter" },
  ]

  const vormWit = surplus(recent(white), 400, VORM_MAX, 6)
  const vormZwart = surplus(recent(black), 400, VORM_MAX, 6)
  const vormDetail = (v: { n: number; delta: number }) =>
    v.n === 0
      ? "nog geen partijen in dit toernooi"
      : `${v.delta >= 0 ? "+" : "−"}${Math.abs(v.delta * v.n).toFixed(1)} punten t.o.v. verwacht in ${v.n} ${v.n === 1 ? "partij" : "partijen"} dit toernooi`
  factors.push({ label: `Vorm ${input.whiteName}`, elio: vormWit.elio, detail: vormDetail(vormWit) })
  factors.push({ label: `Vorm ${input.blackName}`, elio: -vormZwart.elio, detail: vormDetail(vormZwart) })

  const duels = white.filter((g) => g.opponentId === input.blackId)
  const duel = surplus(duels, 300, DUEL_MAX, 4)
  if (duels.length > 0) {
    const score = duels.reduce((s, g) => s + g.score, 0)
    factors.push({
      label: "Onderlinge duels",
      elio: duel.elio,
      detail: `${input.whiteName} ${String(score).replace(".5", "½")}/${duels.length}`,
    })
  }

  const totaal = factors.reduce((s, f) => s + f.elio, 0)
  const expected = expectedScore(totaal, 0)
  const eloOnly = expectedScore(input.whiteElo, input.blackElo)

  // Remise: eigen remisepercentage van beide spelers, kleiner bij een groot krachtsverschil
  const basis = (drawRate(white) + drawRate(black)) / 2
  const draw = clamp(basis * Math.pow(1 - Math.abs(2 * expected - 1), 0.6), 0, 2 * Math.min(expected, 1 - expected))

  return {
    white: expected - draw / 2,
    draw,
    black: 1 - expected - draw / 2,
    expected,
    eloOnly,
    factors,
  }
}

