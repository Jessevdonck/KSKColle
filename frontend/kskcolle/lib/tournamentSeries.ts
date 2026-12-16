/**
 * Toernooireeksen (herfst, lente, snelschaak, zomer): welke toernooien bij welke
 * reeks horen, de edities per reeks en de huidige (laatst gespeelde) editie.
 */

export type SeriesKey = "herfst" | "lente" | "blitz" | "zomer"

export type SeriesInfo = {
  key: SeriesKey
  /** URL-segment: /toernooien/<slug> */
  slug: string
  name: string
  tagline: string
  /** Slug van de erelijst (/erelijsten/<slug>) */
  erelijst: string
  erelijstLabel: string
  /** Tab op de reglementenpagina (/toernooien/reglement?tab=<tab>) */
  reglement: string
}

export const SERIES: SeriesInfo[] = [
  {
    key: "herfst",
    slug: "herfstcompetitie",
    name: "Herfstcompetitie",
    tagline: "Zwitsers toernooi in het najaar",
    erelijst: "herfsttoernooi",
    erelijstLabel: "Erelijst Herfsttoernooi",
    reglement: "herfst",
  },
  {
    key: "lente",
    slug: "lentecompetitie",
    name: "Lentecompetitie",
    tagline: "Het clubkampioenschap, gespeeld in klassen",
    erelijst: "clubkampioenschap",
    erelijstLabel: "Erelijst Clubkampioenschap",
    reglement: "lente",
  },
  {
    key: "blitz",
    slug: "snelschaakkampioenschap",
    name: "Snelschaakkampioenschap",
    tagline: "Eén avond snelschaak, per klasse",
    erelijst: "snelschaakkampioenschap",
    erelijstLabel: "Erelijst Snelschaak",
    reglement: "blitz",
  },
  {
    key: "zomer",
    slug: "zomertoernooi",
    name: "Zomertoernooi",
    tagline: "Zwitsers toernooi tijdens de zomermaanden",
    erelijst: "zomertoernooi",
    erelijstLabel: "Erelijst Zomertoernooi",
    reglement: "zomer",
  },
]

export const seriesByKey = (key: SeriesKey) => SERIES.find((s) => s.key === key)!

export function seriesOf(naam: string): SeriesInfo | null {
  const n = naam.toLowerCase()
  if (n.includes("jeugd")) return null
  if (n.includes("herfst")) return seriesByKey("herfst")
  if (n.includes("lente")) return seriesByKey("lente")
  if (n.includes("zomer")) return seriesByKey("zomer")
  if (n.includes("blitz") || n.includes("snelschaak")) return seriesByKey("blitz")
  return null
}

export type SeriesTournament = {
  tournament_id: number
  naam: string
  class_name?: string | null
  is_youth?: boolean
  finished?: boolean
  participations: Array<{
    user_id?: number
    score?: number | null
    user?: { user_id: number; voornaam: string; achternaam: string }
  }>
  rounds?: Array<{ ronde_datum?: string | Date | null }>
}

export type Edition = {
  naam: string
  /** Korte naam: het jaartal ("2025-2026") */
  label: string
  /** Toernooi waarnaar gelinkt wordt (eerste klasse) */
  linkId: number
  ids: number[]
  classes: string[]
  players: number
  start: Date | null
  end: Date | null
  sortTime: number
  finished: boolean
  /** Winnaar (eerste klasse) als het toernooi gedaan is en er geen gelijkstand is */
  winner: string | null
  /** Leider van een lopend toernooi (zonder gelijkstand) */
  leader: string | null
}

export const CLASS_ORDER = [
  "Eerste Klasse",
  "Tweede Klasse",
  "Tweede en Derde Klasse",
  "Derde Klasse",
  "Vierde Klasse",
  "Vierde en Vijfde Klasse",
  "Vijfde Klasse",
  "Zesde Klasse",
  "Zevende Klasse",
]

const classRank = (c?: string | null) => {
  if (!c) return -1
  const i = CLASS_ORDER.indexOf(c)
  return i === -1 ? CLASS_ORDER.length : i
}

/** "Herfstcompetitie 2025-2026" -> "2025-2026" */
export function editionLabel(naam: string): string {
  const range = naam.match(/(?:19|20)\d{2}\s*-\s*(?:19|20)\d{2}/)
  if (range) return range[0].replace(/\s+/g, "")
  const single = naam.match(/(?:19|20)\d{2}/)
  return single ? single[0] : naam
}

/** Gebruikelijke eindmaand per reeks (0 = januari), voor edities zonder speeldata */
const TYPICAL_END_MONTH: Record<SeriesKey, number> = { herfst: 11, lente: 4, zomer: 7, blitz: 5 }

/** Einde van de editie: het jaar in de naam is leidend, de laatste speeldag telt als die erbij past. */
function seasonEnd(naam: string, key: SeriesKey, end: Date | null): number {
  const range = naam.match(/((?:19|20)\d{2})\s*-\s*((?:19|20)\d{2})/)
  const single = naam.match(/(?:19|20)\d{2}/)
  let years: number[]
  let fallbackYear: number
  if (range) {
    const [y1, y2] = [Number(range[1]), Number(range[2])]
    years = key === "herfst" ? [y1] : [y1, y2]
    fallbackYear = key === "herfst" ? y1 : y2
  } else if (single) {
    fallbackYear = Number(single[0])
    years = [fallbackYear]
  } else {
    return end?.getTime() ?? 0
  }
  if (end && years.includes(end.getFullYear())) return end.getTime()
  return new Date(fallbackYear, TYPICAL_END_MONTH[key], 15).getTime()
}

function topPlayer(t: SeriesTournament): string | null {
  const scored = t.participations.filter((p) => p.user && typeof p.score === "number")
  if (scored.length === 0) return null
  const sorted = [...scored].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  if (!sorted[0].score) return null
  if (sorted.length > 1 && sorted[0].score === sorted[1].score) return null
  const u = sorted[0].user!
  return `${u.voornaam} ${u.achternaam}`.trim()
}

/** Alle edities van een reeks, meest recente eerst. Dubbele toernooien (actief + archief) tellen één keer. */
export function buildEditions(tournaments: SeriesTournament[], key: SeriesKey): Edition[] {
  const unique = new Map<number, SeriesTournament>()
  for (const t of tournaments) {
    if (t.is_youth) continue
    if (seriesOf(t.naam)?.key !== key) continue
    unique.set(t.tournament_id, t)
  }

  const byName = new Map<string, SeriesTournament[]>()
  for (const t of unique.values()) {
    const list = byName.get(t.naam) ?? []
    list.push(t)
    byName.set(t.naam, list)
  }

  return [...byName.entries()]
    .map(([naam, list]) => {
      const sorted = [...list].sort((a, b) => classRank(a.class_name) - classRank(b.class_name))
      const dates = list
        .flatMap((t) => t.rounds ?? [])
        .map((r) => (r.ronde_datum ? new Date(r.ronde_datum) : null))
        .filter((d): d is Date => d !== null && !Number.isNaN(d.getTime()))
        .sort((a, b) => a.getTime() - b.getTime())
      const start = dates[0] ?? null
      const end = dates[dates.length - 1] ?? null
      const finished = list.every((t) => t.finished !== false)
      const top = topPlayer(sorted[0])
      return {
        naam,
        label: editionLabel(naam),
        linkId: sorted[0].tournament_id,
        ids: sorted.map((t) => t.tournament_id),
        classes: sorted.map((t) => t.class_name).filter((c): c is string => !!c),
        players: new Set(list.flatMap((t) => t.participations.map((p) => p.user?.user_id ?? p.user_id))).size,
        start,
        end,
        sortTime: seasonEnd(naam, key, end),
        finished,
        winner: finished ? top : null,
        leader: finished ? null : top,
      }
    })
    .sort((a, b) => b.sortTime - a.sortTime || b.naam.localeCompare(a.naam, "nl"))
}

const monthYear = (d: Date) => d.toLocaleDateString("nl-BE", { month: "short", year: "numeric" })

export function periodLabel(start: Date | null, end: Date | null): string | null {
  if (!start || !end) return null
  if (start.toDateString() === end.toDateString()) {
    return start.toLocaleDateString("nl-BE", { day: "numeric", month: "short", year: "numeric" })
  }
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) return monthYear(end)
  return start.getFullYear() === end.getFullYear()
    ? `${start.toLocaleDateString("nl-BE", { month: "short" })} – ${monthYear(end)}`
    : `${monthYear(start)} – ${monthYear(end)}`
}
