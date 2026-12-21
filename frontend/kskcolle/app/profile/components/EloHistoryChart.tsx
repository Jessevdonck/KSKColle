"use client"

import { useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { TrendingUp } from "lucide-react"
import { RATING_KINDS, type RatingKind } from "./RatingKind"

interface RatingPoint {
  period: string // "YYYY-MM"
  rating: number
}

interface EloHistoryChartProps {
  history: RatingPoint[]
  /** Aparte Blitz-Elio (blitz-/snelschaakkampioenschap), los van de Elio */
  blitzHistory?: RatingPoint[]
  /** FIDE-rating (standaard), maandelijks */
  fideHistory?: RatingPoint[]
  /** Toernooien met hun ratingwijziging, getoond in de tooltip bij het verwerkingsmoment waarop ze vallen */
  contributions?: Partial<Record<RatingKind, Contribution[]>>
  /** Hoogste ratings ooit (ook van vóór de historiek), getoond in de kop */
  peaks?: Partial<Record<SeriesKey, number | null>>
  /**
   * Overleden spelers: geen vlakke lijn na hun laatste verwerking. Voor alle anderen loopt
   * de lijn horizontaal door tot het laatste verwerkingsmoment tot nu.
   */
  overleden?: boolean
  compact?: boolean
}

/** Eén toernooi dat aan een ratingverwerking bijdroeg */
export interface Contribution {
  period: string // "YYYY-MM" (maand van de laatste speeldag)
  naam: string
  class_name?: string | null
  rating_change: number
}

/** Lijnen in de grafiek: de clubratings en de FIDE-rating */
// Jeugdpartijen hebben geen rating en dus geen lijn in de grafiek
type SeriesKey = Exclude<RatingKind, "jeugd"> | "fide"
const SERIES: Record<SeriesKey, { label: string; color: string }> = {
  elio: RATING_KINDS.elio,
  blitz: RATING_KINDS.blitz,
  fide: { label: "FIDE", color: "#64748b" },
}
const SERIES_ORDER: SeriesKey[] = ["elio", "blitz", "fide"]

/** FIDE publiceert maandelijks: elk punt op de eerste van zijn maand */
function monthMoment(period: string): number | null {
  const [year, month] = period.split("-").map(Number)
  if (!year || !month) return null
  return new Date(year, month - 1, 1).getTime()
}

const MAANDEN_LANG = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"]

const MAANDEN = ["jan.", "feb.", "mrt.", "apr.", "mei", "jun.", "jul.", "aug.", "sep.", "okt.", "nov.", "dec."]

/**
 * Ratingverwerkingen vallen telkens op een vast moment: die na de herfstcompetitie op
 * 1 januari, die na de lentecompetitie op 1 juli. Een verwerking die in de historiek als
 * december en januari (of mei en juli) staat, wordt zo één punt in plaats van twee.
 * Oktober t.e.m. maart -> 1 januari (oktober-december schuiven naar het volgende jaar),
 * april t.e.m. september -> 1 juli.
 */
function processingMoment(period: string): number | null {
  const [year, month] = period.split("-").map(Number)
  if (!year || !month) return null
  if (month >= 10) return new Date(year + 1, 0, 1).getTime()
  if (month <= 3) return new Date(year, 0, 1).getTime()
  return new Date(year, 6, 1).getTime()
}

/**
 * Eén punt per ratingwijziging.
 * - Een punt met dezelfde rating als het vorige is geen wijziging (bv. dezelfde
 *   verwerking als december én januari in de historiek): geen apart punt.
 * - Normaal staat een punt op zijn verwerkingsmoment (1 januari / 1 juli). Valt er al
 *   een andere wijziging op dat moment, dan schuift de vroegere naar haar eigen maand,
 *   zodat geen enkele wijziging wegvalt.
 * Geeft ook per periode het tijdstip terug, zodat de tooltip de bijdragen vindt.
 */
function toMoments(points: RatingPoint[]): { moments: Map<number, number>; periodTime: Map<string, number> } {
  const moments = new Map<number, number>()
  const periodTime = new Map<string, number>()
  const periodAt = new Map<number, string>()
  let prev: number | undefined
  for (const p of [...points].sort((a, b) => a.period.localeCompare(b.period))) {
    const t = processingMoment(p.period)
    if (t === null) continue
    if (p.rating === prev) {
      // geen wijziging: hoort bij het vorige punt
      const prevPeriod = [...periodTime.entries()].at(-1)
      if (prevPeriod) periodTime.set(p.period, prevPeriod[1])
      continue
    }
    prev = p.rating
    const taken = periodAt.get(t)
    if (taken !== undefined) {
      const own = monthMoment(taken)
      if (own !== null && own !== t && !moments.has(own)) {
        moments.set(own, moments.get(t)!)
        periodAt.set(own, taken)
        for (const [period, time] of periodTime) if (time === t) periodTime.set(period, own)
      }
    }
    moments.set(t, p.rating)
    periodAt.set(t, p.period)
    periodTime.set(p.period, t)
  }
  return { moments, periodTime }
}

const tickLabel = (t: number) => {
  const d = new Date(t)
  return `${MAANDEN[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`
}
const longLabel = (t: number) => {
  const d = new Date(t)
  return `1 ${MAANDEN_LANG[d.getMonth()]} ${d.getFullYear()}`
}

type Row = {
  t: number
  elio?: number
  blitz?: number
  fide?: number
  /** Geen verwerking op dit moment: de rating is overgenomen van de vorige */
  filled?: Partial<Record<RatingKind, boolean>>
}

/** Verwerkingsmomenten (1 januari en 1 juli) van `from` t.e.m. `to` */
function processingGrid(from: number, to: number): number[] {
  const out: number[] = []
  const start = new Date(from)
  for (let y = start.getFullYear(); ; y++) {
    for (const m of [0, 6]) {
      const t = new Date(y, m, 1).getTime()
      if (t > to) return out
      if (t >= from) out.push(t)
    }
  }
}

/** Bijdragen per punt in de grafiek */
function contributionsByMoment(list: Contribution[] = [], periodTime: Map<string, number>): Map<number, Contribution[]> {
  const out = new Map<number, Contribution[]>()
  for (const c of list) {
    const t = periodTime.get(c.period) ?? processingMoment(c.period)
    if (t === null) continue
    out.set(t, [...(out.get(t) ?? []), c])
  }
  return out
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)

export default function EloHistoryChart({
  history,
  blitzHistory = [],
  fideHistory = [],
  peaks = {},
  contributions = {},
  overleden = false,
  compact,
}: EloHistoryChartProps) {
  const seriesData: Record<SeriesKey, RatingPoint[]> = { elio: history, blitz: blitzHistory, fide: fideHistory }
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({ elio: true, blitz: true, fide: true })
  // Breedte van de grafiek: in een smal vak enkel januari labelen, anders januari én juli
  const [width, setWidth] = useState(600)

  // Beide reeksen op één tijdsas: per verwerkingsmoment een rij met (optioneel) Elio en/of Blitz-Elio
  const allData = useMemo(() => {
    const rows = new Map<number, Row>()
    const row = (t: number) => {
      let r = rows.get(t)
      if (!r) rows.set(t, (r = { t }))
      return r
    }
    // Laatste verwerkingsmoment tot nu (1 januari of 1 juli)
    const now = new Date()
    const latestMoment = new Date(now.getFullYear(), now.getMonth() >= 6 ? 6 : 0, 1).getTime()
    const series: [RatingKind, RatingPoint[]][] = [
      ["elio", history],
      ["blitz", blitzHistory],
    ]
    for (const [key, points] of series) {
      const { moments } = toMoments(points)
      if (moments.size === 0) continue
      const times = [...moments.keys()].sort((a, b) => a - b)
      const first = times[0]
      const last = times[times.length - 1]
      // Momenten zonder verwerking: de vorige rating aanhouden (vlakke lijn), ook na de
      // laatste verwerking tot vandaag; voor overleden spelers stopt de lijn daar.
      const end = overleden ? last : Math.max(last, latestMoment)
      let current = moments.get(first)!
      for (const t of new Set([...processingGrid(first, end), ...times].sort((a, b) => a - b))) {
        const r = row(t)
        if (moments.has(t)) {
          current = moments.get(t)!
          r[key] = current
        } else {
          r[key] = current
          r.filled = { ...r.filled, [key]: true }
        }
      }
    }
    for (const p of fideHistory) {
      const t = monthMoment(p.period)
      if (t !== null) row(t).fide = p.rating
    }
    return [...rows.values()].sort((a, b) => a.t - b.t)
  }, [history, blitzHistory, fideHistory, overleden])

  // Tijdas enkel over de zichtbare lijnen: een uitgezette reeks (bv. FIDE vanaf 2012)
  // rekt de as niet meer op
  const { data, ticks } = useMemo(() => {
    const keys = SERIES_ORDER.filter((k) => visible[k])
    const data = allData.filter((r) => keys.some((k) => r[k] !== undefined))

    // Vaste maatstreepjes: 1 januari en 1 juli van elk jaar
    const ticks: number[] = []
    if (data.length) {
      const first = new Date(data[0].t)
      const last = new Date(data[data.length - 1].t)
      for (let y = first.getFullYear(); y <= last.getFullYear(); y++) {
        for (const m of [0, 6]) {
          const t = new Date(y, m, 1).getTime()
          if (t >= data[0].t && t <= data[data.length - 1].t) ticks.push(t)
        }
      }
    }
    return { data, ticks }
  }, [allData, visible])

  const contributionMaps = useMemo(
    () => ({
      elio: contributionsByMoment(contributions.elio, toMoments(history).periodTime),
      blitz: contributionsByMoment(contributions.blitz, toMoments(blitzHistory).periodTime),
    }),
    [contributions.elio, contributions.blitz, history, blitzHistory],
  )

  const available = SERIES_ORDER.filter((k) => seriesData[k].length > 0)
  if (available.length === 0) return null
  const shown = available.filter((k) => visible[k])

  const toggle = (key: SeriesKey) =>
    setVisible((v) => {
      // minstens één lijn zichtbaar houden
      if (v[key] && shown.length === 1) return v
      return { ...v, [key]: !v[key] }
    })

  return (
    <Card className={`flex flex-col ${compact ? "border border-border/50" : ""}`}>
      <CardHeader className={compact ? "py-2 px-4" : undefined}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className={compact ? "text-sm font-semibold flex items-center gap-2" : "text-base flex items-center gap-2"}>
            <TrendingUp className="h-4 w-4" />
            Ratingprogressie
          </CardTitle>
          {/* Hoogste rating ooit per soort */}
          <div className="mr-auto flex items-center gap-2 text-xs text-muted-foreground">
            {available.map((key) => {
              const peak = Math.max(peaks[key] ?? 0, ...seriesData[key].map((p) => p.rating))
              return peak > 0 ? (
                <span key={key} className="tabular-nums">
                  Max {SERIES[key].label} <span className="font-semibold text-textColor">{peak}</span>
                </span>
              ) : null
            })}
          </div>
          {available.length > 1 && (
            <div className="flex items-center gap-1" role="group" aria-label="Zichtbare ratings">
              {available.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggle(key)}
                  aria-pressed={visible[key]}
                  className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors ${
                    visible[key]
                      ? "border-border bg-background text-foreground"
                      : "border-transparent bg-muted text-muted-foreground line-through"
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: visible[key] ? SERIES[key].color : "currentColor" }}
                  />
                  {SERIES[key].label}
                </button>
              ))}
            </div>
          )}
        </div>
      </CardHeader>
      {/* De grafiek vult de volle hoogte van de kaart (minstens 220 px) */}
      <CardContent className={`flex-1 ${compact ? "pt-0 px-4 pb-3" : ""}`}>
        <div className="relative h-full min-h-[220px]">
          <div className="absolute inset-0">
            <ResponsiveContainer width="100%" height="100%" onResize={(w) => setWidth(w)}>
              <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="t"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  ticks={ticks}
                  tickFormatter={tickLabel}
                  // Elk januari- en julistreepje een label (schuin); is de grafiek te smal, enkel januari
                  interval={ticks.length && (width - 48) / ticks.length < 15 ? 1 : 0}
                  angle={-45}
                  textAnchor="end"
                  height={44}
                  tick={{ fontSize: compact ? 9 : 10 }}
                />
                <YAxis tick={{ fontSize: compact ? 10 : 11 }} domain={["auto", "auto"]} width={40} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as Row
                    return (
                      <div className="rounded border bg-background px-2 py-1.5 text-xs shadow">
                        <div className="font-medium">{longLabel(row.t)}</div>
                        {shown.map((key) =>
                          row[key] !== undefined ? (
                            <div key={key}>
                              <div className="flex items-center gap-1.5">
                                <span className="inline-block h-2 w-2 rounded-full" style={{ background: SERIES[key].color }} />
                                {SERIES[key].label}: {row[key]}
                                {key !== "fide" && row.filled?.[key] && (
                                  <span className="text-muted-foreground">(geen verwerking)</span>
                                )}
                              </div>
                              {/* Toernooien die aan deze verwerking bijdroegen */}
                              {key !== "fide" &&
                                (contributionMaps[key].get(row.t) ?? []).map((c, i) => (
                                  <div key={i} className="flex justify-between gap-3 pl-3.5 text-muted-foreground">
                                    <span>
                                      {c.naam}
                                      {c.class_name ? ` – ${c.class_name}` : ""}
                                    </span>
                                    <span
                                      className={`tabular-nums font-medium ${
                                        c.rating_change > 0 ? "text-green-600" : c.rating_change < 0 ? "text-red-600" : ""
                                      }`}
                                    >
                                      {signed(c.rating_change)}
                                    </span>
                                  </div>
                                ))}
                            </div>
                          ) : null,
                        )}
                      </div>
                    )
                  }}
                />
                {shown.map((key) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    stroke={SERIES[key].color}
                    strokeWidth={2}
                    // FIDE heeft een punt per maand: enkel de lijn tonen
                    // Overgenomen ratings (geen verwerking) krijgen geen punt
                    dot={
                      key === "fide"
                        ? false
                        : (props: { cx?: number; cy?: number; payload?: Row; index?: number }) => {
                            const { cx, cy, payload, index } = props
                            if (cx == null || cy == null || payload?.filled?.[key]) return <g key={index} />
                            return (
                              <circle
                                key={index}
                                cx={cx}
                                cy={cy}
                                r={compact ? 2 : 3}
                                fill="#fff"
                                stroke={SERIES[key].color}
                                strokeWidth={2}
                              />
                            )
                          }
                    }
                    connectNulls
                    name={SERIES[key].label}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
