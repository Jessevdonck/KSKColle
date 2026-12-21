"use client"

import { ArrowLeft, Crown, Medal, Trophy } from "lucide-react"
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react"
import Link from 'next/link'
import useSWR from "swr"
import { getAll, getAllHonors } from "../../api/index"

import {
  cleanPlayerName,
  fetchErelijstRows,
  processSimpleData,
  processKlasseData,
  processZomerData,
  processSnelschaakData,
  processQuizData,
  processKonijnData,
  processMegalijstData,
  computeRanking,
  klasseIndex,
  processRecordsData,
  EXCEL_FILES,
  splitWinners,
  nameKey,
  type ErelijstFormat,
  type Result,
  type KlasseResult,
  type QuizResult,
  type KonijnResult,
  type RankingResult,
  type RecordResult,
} from "../../../lib/erelijsten"
import PlayerLink from "@/app/components/PlayerLink"

/** Naam in een erelijst: link naar het profiel als die speler er een heeft, anders gewone tekst. */
const createClickableName = (name: string): ReactNode => {
  const displayName = cleanPlayerName(name)
  if (!displayName || displayName === '-') {
    return <span className="text-gray-500">{displayName || '-'}</span>
  }

  // Gedeelde titel ("Naam A & Naam B"): elke speler apart aanklikbaar.
  // Cellen als "Geen Winnaar" zijn geen speler en krijgen dus geen profiellink.
  const spelers = splitWinners(displayName)
  if (spelers.length === 0) {
    return <span className="text-gray-500">{displayName}</span>
  }
  if (spelers.length > 1) {
    return (
      <span className="whitespace-normal">
        {spelers.map((speler, i) => (
          <Fragment key={speler}>
            {i > 0 && <span className="text-gray-400"> &amp; </span>}
            {createClickableName(speler)}
          </Fragment>
        ))}
      </span>
    )
  }

  return <PlayerLink name={displayName} className="text-gray-900" />
}

/** Medailles in zachte tinten (zoals in het palmares op het profiel) */
const MEDAIL_STIJL: Record<1 | 2 | 3, string> = {
  1: "bg-[#F7E6BF] text-[#5c4813]",
  2: "bg-[#F0F0F0] text-[#3f3f46] ring-1 ring-inset ring-[#d4d4d8]",
  3: "bg-[#F3CABF] text-[#6b2f1f]",
}
const MEDAIL_LABEL: Record<1 | 2 | 3, string> = { 1: "Winnaar", 2: "Tweede", 3: "Derde" }

/** Kolomkop met een medaille-bolletje, eventueel met tekst ernaast */
const MedalHeader = ({ plaats, label }: { plaats: 1 | 2 | 3; label?: string | false }) => (
  <span className="inline-flex items-center gap-1.5" title={MEDAIL_LABEL[plaats]}>
    <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${MEDAIL_STIJL[plaats]}`}>
      {plaats}
    </span>
    {label !== false && <span className={label ? '' : 'hidden sm:inline'}>{label ?? MEDAIL_LABEL[plaats]}</span>}
  </span>
)

// ---------------------------------------------------------------------------
// Gedeelde UI-template: één consistente, compacte tabelstijl voor elke erelijst.
// ---------------------------------------------------------------------------

interface ErelijstColumn<T> {
  header: ReactNode
  align?: 'left' | 'center'
  render: (row: T) => ReactNode
  emphasize?: boolean
  /** Vaste kolombreedte (bv. "70px" of "30%"). Zorgt dat kolommen over alle secties
   *  van hetzelfde formaat verticaal gelijk uitlijnen, ipv per tabel auto-sized. */
  width?: string
}

/**
 * Eén compacte tabel in de huisstijl. Wordt door alle toernooiformaten gebruikt.
 * `table-fixed` + een `<colgroup>` zorgt dat identieke kolomdefinities altijd dezelfde
 * breedte krijgen, ook wanneer dezelfde tabel meerdere keren na elkaar voorkomt
 * (bv. één per jaar) — zo blijft alles mooi onder elkaar uitgelijnd.
 */
function ErelijstTable<T>({
  columns,
  rows,
  keyFn,
  emptyLabel = "Geen data gevonden",
}: {
  columns: ErelijstColumn<T>[]
  rows: T[]
  keyFn: (row: T, index: number) => string | number
  emptyLabel?: string
}) {
  if (rows.length === 0) {
    return <div className="px-2 py-3 text-xs text-gray-500 text-center">{emptyLabel}</div>
  }

  return (
    <div className="overflow-auto">
      <table className="w-full text-xs table-fixed">
        <colgroup>
          {columns.map((col, i) => (
            <col key={i} style={col.width ? { width: col.width } : undefined} />
          ))}
        </colgroup>
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col, i) => (
              <th
                key={i}
                className={`px-1 sm:px-2 py-1 font-semibold text-gray-600 border-b border-gray-200 truncate ${col.align === 'center' ? 'text-center' : 'text-left'}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row, index) => (
            <tr key={keyFn(row, index)} className={index % 2 === 0 ? "bg-surface" : "bg-gray-50/70"}>
              {columns.map((col, i) => (
                <td
                  key={i}
                  className={`px-1 sm:px-2 py-1 sm:truncate text-gray-700 ${col.align === 'center' ? 'text-center' : ''} ${col.emphasize ? 'font-medium text-gray-900' : ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Gegroepeerde sectie (bv. per jaar, per klasse, per record) rond een ErelijstTable. */
function ErelijstSection({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="bg-gray-50 px-2 py-1 border-b border-gray-200">
        <h3 className="text-xs font-bold text-gray-700">{title}</h3>
      </div>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Clubkampioenschap (klasses): één tabel met alle jaren en klassen
// ---------------------------------------------------------------------------

const KLASSE_LABELS = ['1ste Klasse', '2de Klasse', '3de Klasse', '4de Klasse', '5de Klasse']

/** Vaste sleutel per klasse ("Eerste Klasse" = "1ste Klasse"), zodat Excel en automatische podia samenvallen */
const klasseKey = (klasse: string): string => {
  const i = klasseIndex(klasse)
  return i >= 0 ? KLASSE_LABELS[i] : klasse
}

/** "1ste Klasse" → op gsm enkel "1ste", vanaf sm volledig */
const KlasseLabel = ({ klasse }: { klasse: string }) => {
  const label = klasseKey(klasse)
  const m = label.match(/^(.*) Klasse$/)
  return m ? (
    <>
      {m[1]}
      <span className="hidden sm:inline"> Klasse</span>
    </>
  ) : (
    <>{label}</>
  )
}

type KlasseRij = KlasseResult['klasses'][number]

/**
 * Alle jaren in één tabel: het jaartal staat één keer per jaar (rowspan) en een lijn scheidt
 * de jaren. Met `klasse` ingevuld enkel die klasse, zonder klassekolom. Namen lopen door op een
 * volgende regel in plaats van afgekapt te worden (belangrijk op gsm).
 */
function KlasseTable({
  years,
  klasse,
  yearCell,
  klasseCell,
}: {
  years: KlasseResult[]
  klasse: string | null
  yearCell: (jaar: number) => ReactNode
  klasseCell: (jaar: number, k: KlasseRij) => ReactNode
}) {
  const groups = years
    .map((y) => ({
      jaar: y.jaar,
      rows: klasse ? y.klasses.filter((k) => klasseKey(k.klasse) === klasse) : y.klasses,
    }))
    .filter((g) => g.rows.length > 0)

  if (groups.length === 0) {
    return <div className="px-2 py-3 text-xs text-gray-500 text-center">Geen data gevonden</div>
  }

  const name = (v?: string) => createClickableName(v || '-')
  const cell = 'px-2 py-1 align-top text-gray-700 break-words'
  return (
    <div className="overflow-auto">
      <table className="w-full table-fixed text-xs">
        <colgroup>
          <col style={{ width: '52px' }} />
          {!klasse && <col className="w-[44px] sm:w-[96px]" />}
          <col />
          <col />
          <col />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-gray-50">
          <tr>
            <th className="px-2 py-1 text-left font-semibold text-gray-600 border-b border-gray-200">Jaar</th>
            {!klasse && <th className="px-2 py-1 text-left font-semibold text-gray-600 border-b border-gray-200"><span className="sm:hidden">Kl.</span><span className="hidden sm:inline">Klasse</span></th>}
            <th className="px-2 py-1 text-left font-semibold text-gray-600 border-b border-gray-200"><MedalHeader plaats={1} /></th>
            <th className="px-2 py-1 text-left font-semibold text-gray-600 border-b border-gray-200"><MedalHeader plaats={2} /></th>
            <th className="px-2 py-1 text-left font-semibold text-gray-600 border-b border-gray-200"><MedalHeader plaats={3} /></th>
          </tr>
        </thead>
        {groups.map((g, gi) => (
          <tbody key={g.jaar} className={gi % 2 === 0 ? 'bg-surface' : 'bg-gray-50/70'}>
            {g.rows.map((k, i) => (
              <tr key={k.klasse} className={i === 0 ? 'border-t border-gray-200' : ''}>
                {i === 0 && (
                  <td rowSpan={g.rows.length} className="px-2 py-1 align-top font-semibold text-gray-900">
                    {yearCell(g.jaar)}
                  </td>
                )}
                {!klasse && <td className={`${cell} font-medium text-gray-900`}>{klasseCell(g.jaar, k)}</td>}
                <td className={`${cell} ${i === 0 && !klasse ? 'font-medium text-gray-900' : ''}`}>{name(k.eerste)}</td>
                <td className={cell}>{name(k.tweede)}</td>
                <td className={cell}>{name(k.derde)}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}

/** Maximale kaartbreedte per formaat (ranking, records en snelschaak gebruiken de volle breedte) */
const KAART_BREEDTE: Record<string, string> = {
  simple: 'max-w-6xl',
  klasses: 'max-w-6xl',
  zomer: 'max-w-3xl',
  konijn: 'max-w-lg',
  quiz: 'max-w-3xl',
  megalijst: 'max-w-4xl',
}

/** Hoofdtabel met daarnaast (vanaf lg) de meervoudige winnaars; op kleinere schermen eronder */
const MetZijkolom = ({ children, zij }: { children: ReactNode; zij: ReactNode }) =>
  zij ? (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0">{children}</div>
      <div className="min-w-0">{zij}</div>
    </div>
  ) : (
    <>{children}</>
  )

const colYear: ErelijstColumn<{ jaar: number }> = {
  header: "Jaar",
  emphasize: true,
  width: "48px",
  render: (r) => r.jaar,
}
const colGoud = <T,>(get: (r: T) => string | undefined): ErelijstColumn<T> => ({
  header: <MedalHeader plaats={1} />,
  render: (r) => createClickableName(get(r) || "-"),
})
const colZilver = <T,>(get: (r: T) => string | undefined): ErelijstColumn<T> => ({
  header: <MedalHeader plaats={2} />,
  render: (r) => createClickableName(get(r) || "-"),
})
const colBrons = <T,>(get: (r: T) => string | undefined): ErelijstColumn<T> => ({
  header: <MedalHeader plaats={3} />,
  render: (r) => createClickableName(get(r) || "-"),
})

interface PrijzenTelling {
  goud: number
  zilver: number
  brons: number
  ratingprijs: number
}

/** Automatisch vastgelegde podia van afgesloten toernooien (uit de database). */
interface HonorTournament {
  tournament_id: number
  naam: string
  class_name?: string | null
  is_youth: boolean
  jaar: number
  podium: Array<{
    position: number
    user: { user_id: number; voornaam: string; achternaam: string }
  }>
  /** Speler(s) met de grootste ratingwinst in het toernooi (ratingprijs) */
  ratingprijs?: Array<{ user_id: number; voornaam: string; achternaam: string }>
}

/** Ratingprijs uit de database als tekst ("A & B" bij gelijkstand). */
const ratingprijsNaam = (honor: HonorTournament): string =>
  (honor.ratingprijs ?? []).map((u) => `${u.voornaam} ${u.achternaam}`).join(' & ')

const honorName = (honor: HonorTournament, position: number): string => {
  // Meerdere spelers op dezelfde plaats = gedeelde plaats ("A & B")
  return honor.podium
    .filter((p) => p.position === position)
    .map((p) => `${p.user.voornaam} ${p.user.achternaam}`)
    .join(' & ')
}

const honorsForCompetition = (honors: HonorTournament[], keywords: string[]): HonorTournament[] =>
  honors.filter(
    (h) => !h.is_youth && keywords.some((k) => h.naam.toLowerCase().includes(k)),
  )

const KLASSE_ORDER = [
  'Eerste Klasse', 'Tweede Klasse', 'Derde Klasse', 'Vierde Klasse', 'Vijfde Klasse',
  'Vierde en Vijfde Klasse', 'Zesde Klasse', 'Zevende Klasse', 'Achtste Klasse',
]

const EMPTY_HONORS: HonorTournament[] = []

interface TournamentSummary {
  tournament_id: number
  naam: string
  class_name?: string | null
  is_youth?: boolean
}

/** Toernooinaam (kleine letters) per erelijst, om jaartallen naar het toernooi te linken */
const TOERNOOI_NAAM: Record<string, string> = {
  herfsttoernooi: 'herfstcompetitie',
  clubkampioenschap: 'lentecompetitie',
  zomertoernooi: 'zomertoernooi',
  snelschaakkampioenschap: 'blitzkampioenschap',
}

/**
 * Jaar -> toernooien van die erelijst. Een seizoen ("Herfstcompetitie 2025-2026") telt
 * voor het eindjaar, net als in de erelijsten en het palmares.
 */
const tournamentsByYear = (tournaments: TournamentSummary[], slug: string) => {
  const map = new Map<number, TournamentSummary[]>()
  const naam = TOERNOOI_NAAM[slug]
  if (!naam) return map
  for (const t of tournaments) {
    if (t.is_youth || !t.naam.toLowerCase().startsWith(naam)) continue
    const jaar = Number(t.naam.match(/(19|20)\d{2}/g)?.at(-1))
    if (!jaar) continue
    const list = map.get(jaar) ?? []
    list.push(t)
    map.set(jaar, list)
  }
  // Hoogste klasse eerst: het jaartal linkt naar de eerste klasse
  for (const list of map.values()) {
    list.sort((a, b) => klasseRang(a.class_name) - klasseRang(b.class_name))
  }
  return map
}

const klasseRang = (klasse?: string | null) => {
  const i = klasse ? klasseIndex(klasse) : -1
  return i < 0 ? (klasse ? 99 : -1) : i
}

/** Jaartal als link naar het toernooi van dat jaar (of gewone tekst als er geen is) */
const YearLink = ({ jaar, id }: { jaar: ReactNode; id?: number }) =>
  id ? (
    <Link href={`/toernooien/${id}`} className="hover:text-mainAccent hover:underline">
      {jaar}
    </Link>
  ) : (
    <>{jaar}</>
  )

const SNELSCHAAK_KLASSEN = ['1ste Klasse', '2de Klasse', '3de Klasse', '4de Klasse', '5de Klasse']

/** Klassenaam uit de database ("Eerste Klasse") naar de kolomnaam van de snelschaak-erelijst. */
const toSnelschaakKlasse = (klasse: string): string => {
  const index = KLASSE_ORDER.indexOf(klasse)
  if (index >= 0 && index < SNELSCHAAK_KLASSEN.length) return SNELSCHAAK_KLASSEN[index]
  return klasse === 'Hoofdtoernooi' ? SNELSCHAAK_KLASSEN[0] : klasse
}

type TitelRij = [speler: string, aantal: number]

/** Tel titels per individuele speler (gedeelde titels tellen voor elke speler) en hou wie er 2+ heeft. */
const meervoudigeWinnaars = (winnaars: Array<string | undefined>): TitelRij[] => {
  const telling: Record<string, number> = {}
  for (const cel of winnaars) {
    for (const speler of splitWinners(cel)) telling[speler] = (telling[speler] || 0) + 1
  }
  return Object.entries(telling)
    .filter(([, aantal]) => aantal >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

/** Zelfde speler(s)? Vergelijkt zonder hoofdletters, accenten of volgorde bij gedeelde plaatsen. */
const zelfdeSpelers = (a: string, b: string): boolean => {
  const key = (cel: string) => splitWinners(cel).map(nameKey).sort().join('|')
  return key(a) === key(b)
}

/**
 * Vul een podium uit de Excel aan met het podium uit de database: lege plaatsen worden
 * ingevuld, maar enkel als de winnaar dezelfde is (anders gaat de Excel volledig voor).
 */
const vulPodiumAan = <T extends { eerste?: string; tweede?: string; derde?: string }>(excel: T, db: { eerste: string; tweede: string; derde: string }): T => {
  if (excel.eerste && !zelfdeSpelers(excel.eerste, db.eerste)) return excel
  return {
    ...excel,
    eerste: excel.eerste || db.eerste,
    tweede: excel.tweede || db.tweede,
    derde: excel.derde || db.derde,
  }
}

const podiumVan = (h: HonorTournament) => ({
  eerste: honorName(h, 1),
  tweede: honorName(h, 2),
  derde: honorName(h, 3),
})

/**
 * Vul een simple/zomer-tabel (één podium per jaar) aan met de podia uit de database:
 * jaren die niet in de Excel staan worden toegevoegd, bestaande jaren aangevuld.
 */
const mergeSimpleHonors = (excelResults: Result[], honors: HonorTournament[], keywords: string[]): Result[] => {
  const byYear = new Map<number, HonorTournament>()
  for (const h of honorsForCompetition(honors, keywords)) {
    // Meerdere klasses in hetzelfde jaar: de hoogste klasse telt voor de simple tabel
    const current = byYear.get(h.jaar)
    if (!current || klasseRang(h.class_name) < klasseRang(current.class_name)) byYear.set(h.jaar, h)
  }
  const excelYears = new Set(excelResults.map((r) => r.jaar))
  const aangevuld = excelResults.map((r) => {
    const h = byYear.get(r.jaar)
    if (!h) return r
    const metPodium = vulPodiumAan(r, podiumVan(h))
    // Lege ratingprijs aanvullen, maar enkel als de winnaar in de Excel dezelfde is
    const hoortBij = !r.eerste || zelfdeSpelers(r.eerste, honorName(h, 1))
    return hoortBij && !r.ratingprijs ? { ...metPodium, ratingprijs: ratingprijsNaam(h) } : metPodium
  })
  const extra: Result[] = [...byYear.values()]
    .filter((h) => !excelYears.has(h.jaar))
    .map((h) => ({ jaar: h.jaar, ...podiumVan(h), ratingprijs: ratingprijsNaam(h) }))
  return [...aangevuld, ...extra].sort((a, b) => a.jaar - b.jaar)
}

/** Klassenaam uit de database ("Vijfde Klasse") in de schrijfwijze van de Excel ("5de Klasse"). */
const EXCEL_KLASSEN = ['1ste Klasse', '2de Klasse', '3de Klasse', '4de Klasse', '5de Klasse']
const excelKlasseNaam = (klasse: string): string => {
  const i = klasseIndex(klasse)
  return i >= 0 ? EXCEL_KLASSEN[i] : klasse
}

/**
 * Vul een klasses-tabel aan met de podia uit de database: ontbrekende jaren en klassen worden
 * toegevoegd, en lege plaatsen in een bestaande klasse ingevuld (als de winnaar overeenkomt).
 */
const mergeKlasseHonors = (excelResults: KlasseResult[], honors: HonorTournament[], keywords: string[]): KlasseResult[] => {
  const perJaar = new Map<number, KlasseResult>(
    excelResults.map((y) => [y.jaar, { ...y, klasses: [...y.klasses] }]),
  )
  for (const h of honorsForCompetition(honors, keywords)) {
    const klasse = excelKlasseNaam(h.class_name || 'Hoofdtoernooi')
    const year = perJaar.get(h.jaar) ?? { jaar: h.jaar, klasses: [] }
    const i = year.klasses.findIndex(
      (k) => k.klasse === klasse || (klasseIndex(k.klasse) >= 0 && klasseIndex(k.klasse) === klasseIndex(klasse)),
    )
    if (i >= 0) year.klasses[i] = vulPodiumAan(year.klasses[i], podiumVan(h))
    else year.klasses.push({ klasse, ...podiumVan(h) })
    perJaar.set(h.jaar, year)
  }
  return [...perJaar.values()]
    .map((y) => ({ ...y, klasses: [...y.klasses].sort((a, b) => klasseRang(a.klasse) - klasseRang(b.klasse)) }))
    .sort((a, b) => a.jaar - b.jaar)
}

export default function ErelijstView({ slug }: { slug: string }) {
  const tournament = EXCEL_FILES.find((t) => t.slug === slug)
  const selectedTournament = tournament?.name ?? ""
  const [results, setResults] = useState<Result[]>([])
  const [klasseResults, setKlasseResults] = useState<KlasseResult[]>([])
  const [quizResults, setQuizResults] = useState<QuizResult[]>([])
  const [konijnResults, setKonijnResults] = useState<KonijnResult[]>([])
  const [megalijstResults, setMegalijstResults] = useState<Result[]>([])
  const [rankingResults, setRankingResults] = useState<RankingResult[]>([])
  const [recordResults, setRecordResults] = useState<RecordResult[]>([])
  const [rawData, setRawData] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [currentFormat, setCurrentFormat] = useState<ErelijstFormat>(tournament?.format ?? 'simple')
  /** Klassefilter bij het clubkampioenschap: null = alle klassen */
  // Gekozen klasse-tab (null = alle klassen); standaard de 1ste Klasse
  const [klasseFilter, setKlasseFilter] = useState<string | null>(KLASSE_LABELS[0])

  // Automatisch vastgelegde podia van afgesloten toernooien
  // (geen `= []` default: een nieuwe array per render zou de effect-dependency
  // hieronder blijven triggeren)
  const { data: honorsData } = useSWR<HonorTournament[]>("honors", getAllHonors, {
    revalidateOnFocus: false,
  })
  const honors = honorsData ?? EMPTY_HONORS
  const { data: tournamentList } = useSWR<TournamentSummary[]>(
    TOERNOOI_NAAM[slug] ? "erelijst-toernooien" : null,
    () => getAll("tournament"),
    { revalidateOnFocus: false },
  )
  const toernooiPerJaar = useMemo(
    () => tournamentsByYear(tournamentList ?? [], slug),
    [tournamentList, slug],
  )
  const toernooiId = (jaar: number, klasse?: string) => {
    const list = toernooiPerJaar.get(jaar)
    if (!list?.length) return undefined
    if (klasse === undefined) return list[0].tournament_id
    const k = klasseIndex(klasse)
    return list.find((t) => t.class_name && klasseIndex(t.class_name) === k)?.tournament_id
  }
  const colYearLinked: ErelijstColumn<{ jaar: number }> = {
    ...colYear,
    render: (r) => <YearLink jaar={r.jaar} id={toernooiId(r.jaar)} />,
  }

  useEffect(() => {
    if (tournament) {
      loadExcelData()
    }
    // Herlaad wanneer de automatische podia binnenkomen zodat ze meegenomen worden
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, honorsData])

  const loadExcelData = async () => {
    if (!tournament) return
    setLoading(true)
    try {
      const jsonData = await fetchErelijstRows(tournament.file)

      setCurrentFormat(tournament.format)

      if (tournament.format === 'quiz') {
        // Process quiz format
        const processedQuizResults = processQuizData(jsonData)
        setQuizResults(processedQuizResults)
        setResults([]) // Clear simple results
        setKlasseResults([]) // Clear klasse results
        setKonijnResults([]) // Clear konijn results
        setMegalijstResults([]) // Clear megalijst results
        setRankingResults([]) // Clear ranking results
        setRecordResults([]) // Clear record results
        setRawData([]) // Clear raw data
      } else if (tournament.format === 'konijn') {
        // Process konijn format
        const processedKonijnResults = processKonijnData(jsonData)
        setKonijnResults(processedKonijnResults)
        setResults([]) // Clear simple results
        setKlasseResults([]) // Clear klasse results
        setQuizResults([]) // Clear quiz results
        setMegalijstResults([]) // Clear megalijst results
        setRankingResults([]) // Clear ranking results
        setRecordResults([]) // Clear record results
        setRawData([]) // Clear raw data
      } else if (tournament.format === 'megalijst') {
        // Process megalijst format
        const processedMegalijstResults = processMegalijstData(jsonData)
        setMegalijstResults(processedMegalijstResults)
        setResults([]) // Clear simple results
        setKlasseResults([]) // Clear klasse results
        setQuizResults([]) // Clear quiz results
        setKonijnResults([]) // Clear konijn results
        setRankingResults([]) // Clear ranking results
        setRecordResults([]) // Clear record results
        setRawData([]) // Clear raw data
      } else if (tournament.format === 'ranking') {
        // Process ranking format
        // Berekend uit de lente-erelijst (+ automatische podia), zodat gedeelde titels meetellen
        const processedRankingResults = computeRanking(mergeKlasseHonors(processKlasseData(jsonData), honors, ['lente']))
        setRankingResults(processedRankingResults)
        setResults([]) // Clear simple results
        setKlasseResults([]) // Clear klasse results
        setQuizResults([]) // Clear quiz results
        setKonijnResults([]) // Clear konijn results
        setMegalijstResults([]) // Clear megalijst results
        setRecordResults([]) // Clear record results
        setRawData([]) // Clear raw data
      } else if (tournament.format === 'records') {
        // Process records format
        const processedRecordResults = processRecordsData(jsonData)
        setRecordResults(processedRecordResults)
        setResults([]) // Clear simple results
        setKlasseResults([]) // Clear klasse results
        setQuizResults([]) // Clear quiz results
        setKonijnResults([]) // Clear konijn results
        setMegalijstResults([]) // Clear megalijst results
        setRankingResults([]) // Clear ranking results
        setRawData([]) // Clear raw data
      } else if (tournament.format === 'snelschaak') {
        // Eén winnaar per klasse per jaar; automatische podia krijgen dezelfde klassenamen
        const processedSnelschaak = mergeKlasseHonors(processSnelschaakData(jsonData), honors, ['snelschaak', 'blitz'])
          .map((year) => ({
            ...year,
            klasses: year.klasses.map((k) => ({ ...k, klasse: toSnelschaakKlasse(k.klasse) })),
          }))
        setKlasseResults(processedSnelschaak)
        setRawData([]) // Clear raw data
        setResults([]) // Clear simple results
      } else if (tournament.format === 'klasses') {
        const processedKlasseResults = mergeKlasseHonors(processKlasseData(jsonData), honors, ['lente'])
        setKlasseResults(processedKlasseResults)
        setRawData([]) // Clear raw data
        setResults([]) // Clear simple results
      } else if (tournament.format === 'zomer') {
        // Process zomer format
        const processedZomerResults = processZomerData(jsonData)
        setResults(mergeSimpleHonors(processedZomerResults, honors, ['zomer']))
        setKlasseResults([]) // Clear klasse results
        setRawData([]) // Clear raw data
      } else {
        // Process simple format
        const processedResults = processSimpleData(jsonData)
        setResults(mergeSimpleHonors(processedResults, honors, ['herfst']))
        setKlasseResults([]) // Clear klasse results
      }
    } catch (error) {
      console.error('Error loading Excel data:', error)
      setResults([]) // Set empty results on error
      setKlasseResults([])
    } finally {
      setLoading(false)
    }
  }

  const prijzenPerSpeler: Record<string, PrijzenTelling> = {}

  const telPrijs = (cel: string | undefined, prijs: keyof PrijzenTelling) => {
    for (const speler of splitWinners(cel)) {
      prijzenPerSpeler[speler] = prijzenPerSpeler[speler] || { goud: 0, zilver: 0, brons: 0, ratingprijs: 0 }
      prijzenPerSpeler[speler][prijs]++
    }
  }
  results.forEach(({ eerste, tweede, derde, ratingprijs }) => {
    telPrijs(eerste, 'goud')
    telPrijs(tweede, 'zilver')
    telPrijs(derde, 'brons')
    telPrijs(ratingprijs, 'ratingprijs')
  })

  const spelersGesorteerd = Object.entries(prijzenPerSpeler)
    .filter(([, telling]) => (telling.goud + telling.zilver + telling.brons) >= 2)
    // Medaillespiegel: eerst goud, dan zilver, dan brons, dan ratingprijs
    .sort(([naamA, a], [naamB, b]) =>
      b.goud - a.goud ||
      b.zilver - a.zilver ||
      b.brons - a.brons ||
      b.ratingprijs - a.ratingprijs ||
      naamA.localeCompare(naamB, 'nl'),
    )

  // Meervoudige winnaars (alleen titels/1ste plaatsen), geteld per individuele speler
  const meervoudigeTitels: TitelRij[] =
    currentFormat === 'zomer' ? meervoudigeWinnaars(results.map((r) => r.eerste)) : []

  // Snelschaak: meervoudige winnaars per klasse
  const snelschaakWinnaar = (year: KlasseResult, klasse: string) =>
    year.klasses.find((k) => k.klasse === klasse)?.eerste
  const snelschaakKlassen =
    currentFormat === 'snelschaak'
      ? SNELSCHAAK_KLASSEN.filter((klasse) => klasseResults.some((y) => snelschaakWinnaar(y, klasse)))
      : []
  const meervoudigePerKlasse = snelschaakKlassen
    .map((klasse) => ({
      klasse,
      rijen: meervoudigeWinnaars(klasseResults.map((y) => snelschaakWinnaar(y, klasse))),
    }))
    .filter(({ rijen }) => rijen.length > 0)

  // Clubkampioenschap: welke klassen bestaan er, en wie won de gekozen klasse (alle klassen: 1ste) meermaals
  const klassenAanwezig =
    currentFormat === 'klasses'
      ? [...new Set(klasseResults.flatMap((y) => y.klasses.map((k) => klasseKey(k.klasse))))].sort(
          (a, b) => klasseRang(a) - klasseRang(b),
        )
      : []
  const titelKlasse = klasseFilter ?? KLASSE_LABELS[0]
  const meervoudigeKampioenen: TitelRij[] =
    currentFormat === 'klasses'
      ? meervoudigeWinnaars(
          klasseResults.map((y) => y.klasses.find((k) => klasseKey(k.klasse) === titelKlasse)?.eerste),
        )
      : []

  // Meervoudige winnaars: gedeelde sectie-look, twee mogelijke kolomsets
  const meervoudigeWinnaarsHeading = (
    <h2 className="text-sm font-bold mb-1.5 flex items-center space-x-2 text-gray-800">
      <Medal size={16} className="text-mainAccent" /> <span>Meervoudige Winnaars</span>
    </h2>
  )

  const meervoudigeTitelsSection = meervoudigeTitels.length > 0 ? (
    <div>
      {meervoudigeWinnaarsHeading}
      <ErelijstTable
        columns={[
          { header: "Speler", emphasize: true, width: "70%", render: ([speler]: TitelRij) => createClickableName(speler) },
          { header: <MedalHeader plaats={1} label="Titels" />, align: 'center', render: ([, aantal]: TitelRij) => <span className="font-bold">{aantal}</span> },
        ]}
        rows={meervoudigeTitels}
        keyFn={([speler]) => speler}
      />
    </div>
  ) : null

  const meervoudigePerKlasseSection = meervoudigePerKlasse.length > 0 ? (
    <div className="mt-3">
      <h2 className="text-sm font-bold mb-1.5 flex items-center space-x-2 text-gray-800">
        <Medal size={16} className="text-mainAccent" /> <span>Meervoudige Winnaars per klasse</span>
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 items-start">
        {meervoudigePerKlasse.map(({ klasse, rijen }) => (
          <ErelijstSection key={klasse} title={klasse}>
            <ErelijstTable
              columns={[
                { header: "Speler", emphasize: true, width: "70%", render: ([speler]: TitelRij) => createClickableName(speler) },
                { header: <MedalHeader plaats={1} label="Titels" />, align: 'center', render: ([, aantal]: TitelRij) => <span className="font-bold">{aantal}</span> },
              ]}
              rows={rijen}
              keyFn={([speler]) => speler}
            />
          </ErelijstSection>
        ))}
      </div>
    </div>
  ) : null

  const meervoudigeGoudZilverBronsSection = spelersGesorteerd.length > 0 ? (
    <div>
      {meervoudigeWinnaarsHeading}
      <ErelijstTable
        columns={[
          { header: "Speler", emphasize: true, render: ([speler]: [string, PrijzenTelling]) => createClickableName(speler) },
          { header: <MedalHeader plaats={1} label={false} />, align: 'center', width: "36px", render: ([, t]: [string, PrijzenTelling]) => t.goud },
          { header: <MedalHeader plaats={2} label={false} />, align: 'center', width: "36px", render: ([, t]: [string, PrijzenTelling]) => t.zilver },
          { header: <MedalHeader plaats={3} label={false} />, align: 'center', width: "36px", render: ([, t]: [string, PrijzenTelling]) => t.brons },
          { header: "Ratingprijs", align: 'center', width: "90px", render: ([, t]: [string, PrijzenTelling]) => t.ratingprijs },
          { header: "Totaal", align: 'center', width: "52px", render: ([, t]: [string, PrijzenTelling]) => <span className="font-bold">{t.goud + t.zilver + t.brons + t.ratingprijs}</span> },
        ]}
        rows={spelersGesorteerd}
        keyFn={([speler]) => speler}
      />
    </div>
  ) : null

  const isEmpty =
    currentFormat === 'simple' || currentFormat === 'zomer' ? results.length === 0
      : currentFormat === 'quiz' ? quizResults.length === 0
      : currentFormat === 'konijn' ? konijnResults.length === 0
      : currentFormat === 'megalijst' ? megalijstResults.length === 0
      : currentFormat === 'ranking' ? rankingResults.length === 0
      : currentFormat === 'records' ? recordResults.length === 0
      : klasseResults.length === 0

  if (!tournament) {
    return (
      <main className="container mx-auto px-3 py-4">
        <div className="bg-surface rounded-lg border border-gray-200 p-6 text-center">
          <Trophy className="mx-auto text-gray-400 mb-2" size={28} />
          <p className="text-sm text-gray-600 mb-3">Deze erelijst bestaat niet.</p>
          <Link href="/erelijsten" className="text-sm font-medium text-mainAccent hover:underline">
            Terug naar alle erelijsten
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="container mx-auto px-3 py-4">
      <Link
        href="/erelijsten"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-mainAccent transition-colors mb-2"
      >
        <ArrowLeft size={14} />
        Alle erelijsten
      </Link>

      {selectedTournament && (
        // Lijsten niet over de volle schermbreedte uitrekken: namen blijven dicht bij elkaar
        <div
          className={`bg-surface rounded-lg border border-gray-200 overflow-hidden shadow-sm ${KAART_BREEDTE[currentFormat] ?? ''}`}
        >
          <div className="border-b border-border/50 bg-surface px-3 py-2">
            <h2 className="text-sm font-semibold text-gray-900 flex items-center space-x-2">
              <Crown className="text-mainAccent text-yellow-400" size={18} />
              <span>{selectedTournament}</span>
            </h2>
          </div>

          <div className="p-2 sm:p-3">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="flex items-center space-x-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-mainAccent"></div>
                  <div className="text-xs text-gray-600">Laden...</div>
                </div>
              </div>
            ) : isEmpty ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-center">
                  <Trophy className="mx-auto text-gray-400 mb-2" size={28} />
                  <div className="text-xs text-gray-500">Geen data gevonden voor dit toernooi</div>
                </div>
              </div>
            ) : currentFormat === 'quiz' ? (
              <ErelijstTable
                columns={[
                  colYear,
                  { header: "🏆 Ploeg", render: (r: QuizResult) => r.ploeg || "-" },
                  { header: "👥 Leden", render: (r: QuizResult) => r.leden || "-" },
                ]}
                rows={quizResults}
                keyFn={(r) => r.jaar}
              />
            ) : currentFormat === 'konijn' ? (
              <ErelijstTable
                columns={[
                  colYear,
                  { header: "🏆 Winnaar", render: (r: KonijnResult) => createClickableName(r.winnaar || "-") },
                ]}
                rows={konijnResults}
                keyFn={(r) => r.jaar}
              />
            ) : currentFormat === 'megalijst' ? (
              <ErelijstTable
                columns={[
                  colYear,
                  colGoud<Result>((r) => r.eerste),
                  colZilver<Result>((r) => r.tweede),
                  colBrons<Result>((r) => r.derde),
                ]}
                rows={megalijstResults}
                keyFn={(r) => r.jaar}
              />
            ) : currentFormat === 'ranking' ? (
              // Klassen naast elkaar
              <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                {['Eerste Klasse', 'Tweede Klasse', 'Derde Klasse', 'Vierde Klasse', 'Vijfde Klasse'].map((klasseNaam, klasseIndex) => {
                  const klasseRows = rankingResults
                    .filter(r => r.klasses[klasseIndex].eerste > 0)
                    .sort((a, b) => {
                      const aData = a.klasses[klasseIndex]
                      const bData = b.klasses[klasseIndex]
                      if (bData.eerste !== aData.eerste) return bData.eerste - aData.eerste
                      if (bData.tweede !== aData.tweede) return bData.tweede - aData.tweede
                      if (bData.derde !== aData.derde) return bData.derde - aData.derde
                      return a.speler.localeCompare(b.speler, 'nl')
                    })
                  return (
                    <ErelijstSection key={klasseNaam} title={klasseNaam}>
                      <ErelijstTable
                        columns={[
                          { header: "Speler", emphasize: true, width: "40%", render: (r: RankingResult) => createClickableName(r.speler) },
                          { header: <MedalHeader plaats={1} label={false} />, align: 'center', render: (r: RankingResult) => <span className="font-semibold">{r.klasses[klasseIndex].eerste}</span> },
                          { header: <MedalHeader plaats={2} label={false} />, align: 'center', render: (r: RankingResult) => <span className="font-semibold">{r.klasses[klasseIndex].tweede}</span> },
                          { header: <MedalHeader plaats={3} label={false} />, align: 'center', render: (r: RankingResult) => <span className="font-semibold">{r.klasses[klasseIndex].derde}</span> },
                        ]}
                        rows={klasseRows}
                        keyFn={(r) => r.speler}
                      />
                    </ErelijstSection>
                  )
                })}
              </div>
            ) : currentFormat === 'records' ? (
              // Records naast elkaar
              <div className="grid grid-cols-1 items-start gap-2 md:grid-cols-2 xl:grid-cols-3">
                {recordResults.map((record, index) => (
                  <ErelijstSection key={index} title={record.titel}>
                    <ErelijstTable
                      columns={[
                        colYear,
                        { header: "🏆 Winnaar", render: (e: { jaar: number; winnaar: string }) => createClickableName(e.winnaar) },
                      ]}
                      rows={[...record.entries].sort((a, b) => a.jaar - b.jaar)}
                      keyFn={(e, i) => `${e.jaar}-${i}`}
                    />
                  </ErelijstSection>
                ))}
              </div>
            ) : currentFormat === 'snelschaak' ? (
              <>
                <ErelijstTable
                  columns={[
                    colYearLinked,
                    ...snelschaakKlassen.map((klasse): ErelijstColumn<KlasseResult> => ({
                      header: klasse,
                      render: (y) => createClickableName(snelschaakWinnaar(y, klasse) || "-"),
                    })),
                  ]}
                  rows={klasseResults}
                  keyFn={(y) => y.jaar}
                />
                {meervoudigePerKlasseSection}
              </>
            ) : currentFormat === 'klasses' ? (
              <>
                {klassenAanwezig.length > 1 && (
                  <div
                    className="-mx-2 -mt-2 mb-2 flex overflow-x-auto overflow-y-hidden border-b border-gray-200 px-1 [scrollbar-width:none] sm:-mx-3 sm:-mt-3 sm:px-2"
                    role="tablist"
                    aria-label="Klasse"
                  >
                    {[...klassenAanwezig, null].map((k) => {
                      const actief = klasseFilter === k
                      return (
                        <button
                          key={k ?? 'alle'}
                          type="button"
                          role="tab"
                          aria-selected={actief}
                          onClick={() => setKlasseFilter(k)}
                          className={`flex shrink-0 items-center border-b-2 px-2.5 py-2 text-xs font-semibold transition-colors ${
                            actief
                              ? 'border-mainAccent text-gray-900'
                              : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-800'
                          }`}
                        >
                          <span>{k ? <KlasseLabel klasse={k} /> : 'Alle klassen'}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
                <MetZijkolom zij={meervoudigeKampioenen.length > 0 && (
                  <div>
                    <h2 className="text-sm font-bold mb-1.5 flex items-center space-x-2 text-gray-800">
                      <Medal size={16} className="text-mainAccent" />{' '}
                      <span>{(klasseFilter ?? KLASSE_LABELS[0]) === KLASSE_LABELS[0] ? 'Meervoudige clubkampioenen' : `Meervoudige winnaars ${klasseFilter}`}</span>
                    </h2>
                    <ErelijstTable
                      columns={[
                        { header: "Speler", emphasize: true, width: "70%", render: ([speler]: TitelRij) => createClickableName(speler) },
                        { header: <MedalHeader plaats={1} label="Titels" />, align: 'center', render: ([, aantal]: TitelRij) => <span className="font-bold">{aantal}</span> },
                      ]}
                      rows={meervoudigeKampioenen}
                      keyFn={([speler]) => speler}
                    />
                  </div>
                )}>
                  <KlasseTable
                    years={klasseResults}
                    klasse={klasseFilter}
                    yearCell={(jaar) => <YearLink jaar={jaar} id={toernooiId(jaar, klasseFilter ?? undefined)} />}
                    klasseCell={(jaar, k) => <YearLink jaar={<KlasseLabel klasse={k.klasse} />} id={toernooiId(jaar, k.klasse)} />}
                  />
                </MetZijkolom>
              </>
            ) : currentFormat === 'zomer' ? (
              <MetZijkolom zij={meervoudigeTitelsSection}>
                <ErelijstTable
                  columns={[
                    colYearLinked,
                    { header: <MedalHeader plaats={1} />, render: (r: Result) => createClickableName(r.eerste || "-") },
                  ]}
                  rows={results}
                  keyFn={(r) => r.jaar}
                />
              </MetZijkolom>
            ) : (
              // simple format
              <MetZijkolom zij={meervoudigeGoudZilverBronsSection}>
                <ErelijstTable
                  columns={[
                    colYearLinked,
                    colGoud<Result>((r) => r.eerste),
                    colZilver<Result>((r) => r.tweede),
                    colBrons<Result>((r) => r.derde),
                    { header: "Ratingprijs", render: (r: Result) => createClickableName(r.ratingprijs || "-") },
                  ]}
                  rows={results}
                  keyFn={(r) => r.jaar}
                />
              </MetZijkolom>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
