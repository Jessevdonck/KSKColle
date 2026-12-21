"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Chess } from "chess.js"
import {
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Loader2,
  Lock,
  Repeat,
  Search,
  Trophy,
  User,
  X,
} from "lucide-react"
import ChessBoard from "../../admin/puzzles/components/ChessBoard"
import { EngineLijnen, EvalBalk, OpeningRegel } from "../components/EngineAnalyse"
import { useStockfish } from "@/lib/useStockfish"
import { useOpening } from "@/lib/useOpening"
import * as api from "../../api/index.js"
import { useAuth } from "../../contexts/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { MasterStatistiek, VerkennerPartij } from "@/data/partij"
import { rondeLabel } from "@/data/partij"
import { START_FEN, probeerZet } from "@/lib/partijPgn"
import {
  statistieken,
  verwerkPartijen,
  type Kleur,
  type Uitkomst,
  type ZetStatistiek,
} from "@/lib/openingVerkenner"

/** Vanaf zoveel partijen (of minder) in een stelling tonen we de partijen zelf. */
const SPECIFIEK_GENOEG = 10

/** Speelt de zetten (SAN) vanaf de beginstelling; geeft de FEN na elke zet. */
const fensVan = (zetten: string[]) => {
  const chess = new Chess()
  const fens = [START_FEN]
  for (const san of zetten) {
    chess.move(san)
    fens.push(chess.fen())
  }
  return fens
}

const pct = (n: number, totaal: number) => (totaal ? Math.round((n / totaal) * 100) : 0)

/** Korte telling: 1.234.567 → "1,2 mln." */
const telling = (n: number) =>
  n < 10_000 ? n.toLocaleString("nl-BE") : n.toLocaleString("nl-BE", { notation: "compact", maximumFractionDigits: 1 })

type Bron = "eigen" | "masters"

/** Masterstatistiek (wit/remise/zwart) omzetten naar winst/remise/verlies vanuit jouw kleur. */
const vanuitKleur = (s: { wit: number; remise: number; zwart: number }, kleur: Kleur) => ({
  aantal: s.wit + s.remise + s.zwart,
  winst: kleur === "w" ? s.wit : s.zwart,
  remise: s.remise,
  verlies: kleur === "w" ? s.zwart : s.wit,
})

export default function OpeningsverkennerPage() {
  const { user, ready, isAuthed } = useAuth()
  const [gemount, setGemount] = useState(false)
  useEffect(() => setGemount(true), [])

  const [kleur, setKleur] = useState<Kleur>("w")
  const [tegenstanderId, setTegenstanderId] = useState<number | null>(null)
  const [zetten, setZetten] = useState<string[]>([])
  const [ply, setPly] = useState(0)
  const [boardKey, setBoardKey] = useState(0)
  // Bord volgt je kleur; met de draaiknop kan je het zelf omdraaien
  const [gedraaid, setGedraaid] = useState(false)
  const orientatie: "white" | "black" = (kleur === "w") !== gedraaid ? "white" : "black"
  const [bron, setBron] = useState<Bron>("eigen")
  // Engine: zelfde keuze als in de partijviewer, onthouden in deze browser
  const [engineAan, setEngineAan] = useState(false)
  useEffect(() => {
    setEngineAan(localStorage.getItem("partijEngine") !== "uit")
  }, [])
  const wisselEngine = () =>
    setEngineAan((aan) => {
      localStorage.setItem("partijEngine", aan ? "uit" : "aan")
      return !aan
    })

  const { data: partijen, error, isLoading } = useSWR<VerkennerPartij[]>(
    // Sleutel per gebruiker: nooit de cache van iemand anders tonen
    isAuthed && user ? ["partijen-verkenner", user.user_id] : null,
    () => api.getVerkennerPartijen(),
    { revalidateOnFocus: false },
  )

  const verwerkt = useMemo(
    () => (partijen && user ? verwerkPartijen(partijen, user.user_id) : []),
    [partijen, user],
  )

  // Tegenstanders uit je ingevoerde partijen met deze kleur, alfabetisch
  const tegenstanders = useMemo(() => {
    const m = new Map<number, { user_id: number; naam: string; aantal: number }>()
    for (const p of verwerkt) {
      if (p.mijnKleur !== kleur || !p.tegenstander) continue
      const t = m.get(p.tegenstander.user_id) ?? {
        user_id: p.tegenstander.user_id,
        naam: p.tegenstander.naam ?? "Onbekend",
        aantal: 0,
      }
      t.aantal++
      m.set(t.user_id, t)
    }
    return [...m.values()].sort((a, b) => a.naam.localeCompare(b.naam, "nl"))
  }, [verwerkt, kleur])

  const gefilterd = useMemo(
    () =>
      verwerkt.filter(
        (p) => p.mijnKleur === kleur && (tegenstanderId == null || p.tegenstander?.user_id === tegenstanderId),
      ),
    [verwerkt, kleur, tegenstanderId],
  )

  const fens = useMemo(() => fensVan(zetten), [zetten])
  const huidigeFen = fens[ply]
  const stellingenTotNu = useMemo(() => fens.slice(0, ply + 1), [fens, ply])
  const opening = useOpening(stellingenTotNu)
  const stats = useMemo(() => statistieken(gefilterd, huidigeFen), [gefilterd, huidigeFen])
  const engine = useStockfish(huidigeFen, engineAan && gemount)

  // Masterpartijen (Lichess), enkel opgehaald als die bron gekozen is
  const masterSleutel = huidigeFen.split(" ").slice(0, 4).join(" ")
  const {
    data: masters,
    error: mastersFout,
    isLoading: mastersLaden,
  } = useSWR<MasterStatistiek>(
    bron === "masters" && isAuthed ? ["masters", masterSleutel] : null,
    () => api.getMasterStatistiek(huidigeFen),
    { revalidateOnFocus: false, keepPreviousData: true },
  )

  // Masterdata van de vorige stelling blijft (gedimd) staan tot de nieuwe binnen is
  const verouderd = bron === "masters" && !!masters && mastersLaden

  // Wat in de zettenlijst komt, voor de gekozen bron
  const weergave = useMemo((): { zetten: ZetStatistiek[]; totaal: ReturnType<typeof vanuitKleur> } | null => {
    if (bron === "eigen") return { zetten: stats.zetten, totaal: stats.totaal }
    if (!masters) return null
    return {
      zetten: masters.zetten.map((z) => ({ san: z.san, ...vanuitKleur(z, kleur) })),
      totaal: vanuitKleur(masters.totaal, kleur),
    }
  }, [bron, stats, masters, kleur])

  const speel = (san: string) => {
    const chess = new Chess(huidigeFen)
    try {
      chess.move(san)
    } catch {
      return
    }
    // Zelfde zet als de volgende in de lijn: gewoon vooruit, de rest van de lijn blijft
    if (zetten[ply] === san) {
      setPly(ply + 1)
      return
    }
    setZetten([...zetten.slice(0, ply), san])
    setPly(ply + 1)
  }

  const onZet = (from: string, to: string) => {
    const z = probeerZet(huidigeFen, from, to)
    if (z) speel(z.san)
    // Bord altijd terug laten volgen op onze stelling (ook bij een ongeldige zet)
    setBoardKey((k) => k + 1)
  }

  const ga = (n: number) => setPly(Math.max(0, Math.min(zetten.length, n)))

  // Pijltjestoetsen om door de lijn te gaan
  useEffect(() => {
    const opToets = (e: KeyboardEvent) => {
      const doel = e.target as HTMLElement | null
      if (doel && (doel.tagName === "INPUT" || doel.tagName === "TEXTAREA")) return
      if (e.key === "ArrowLeft") setPly((p) => Math.max(0, p - 1))
      else if (e.key === "ArrowRight") setPly((p) => Math.min(zetten.length, p + 1))
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", opToets)
    return () => window.removeEventListener("keydown", opToets)
  }, [zetten.length])

  const kiesKleur = (k: Kleur) => {
    setKleur(k)
    setGedraaid(false)
    // De tegenstander kan met de andere kleur ontbreken
    setTegenstanderId(null)
  }

  if (gemount && ready && !isAuthed) {
    return (
      <div className="mx-auto max-w-3xl px-3 py-10 text-center text-sm text-muted-foreground">
        Log in om de openingsverkenner te gebruiken.
      </div>
    )
  }

  const laden = isLoading || !ready || !gemount

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 md:px-4 md:py-6">
      <Link
        href="/partijen"
        className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-mainAccent"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Partijendatabase
      </Link>
      <div className="mb-3">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900 md:text-2xl">
          <Compass className="h-5 w-5 text-mainAccent" />
          Openingsverkenner
        </h1>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <Lock className="h-3 w-3" />
          Je eigen partijen ziet enkel jij. Masterpartijen komen uit de openingsdatabank van Lichess.
        </p>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-md border border-border" role="group" aria-label="Jouw kleur">
          {(["w", "b"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => kiesKleur(k)}
              aria-pressed={kleur === k}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm transition-colors ${
                kleur === k ? "bg-mainAccent text-white" : "bg-surface text-textColor hover:bg-neutral-50"
              }`}
            >
              <span
                className={`h-3 w-3 rounded-full border border-[#9ca3af] ${k === "w" ? "bg-[#ffffff]" : "bg-[#1f2937]"}`}
              />
              Ik speel {k === "w" ? "wit" : "zwart"}
            </button>
          ))}
        </div>
        {bron === "eigen" && (
          <TegenstanderKiezer
            opties={tegenstanders}
            gekozen={tegenstanderId}
            onKies={setTegenstanderId}
            disabled={laden || !!error}
          />
        )}
      </div>

      {laden && <p className="py-6 text-center text-sm text-muted-foreground">Partijen laden…</p>}
      {error && <p className="py-6 text-center text-sm text-red-600">Je partijen konden niet geladen worden.</p>}
      {partijen && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
          {/* Bord */}
          <div className="min-w-0">
            <div className="mx-auto flex w-full max-w-[520px] items-stretch gap-1.5">
              {engineAan && <EvalBalk resultaat={engine} orientatie={orientatie} />}
              <div className="min-w-0 flex-1">
              <ChessBoard
                key={boardKey}
                fen={huidigeFen}
                onMove={onZet}
                draggable
                orientation={orientatie}
                fillWidth
              />
              </div>
            </div>
            <div className="mx-auto mt-2 flex w-full max-w-[520px] items-center justify-center gap-1">
              <NavKnop label="Begin" onClick={() => ga(0)} disabled={ply === 0}>
                <ChevronFirst className="h-4 w-4" />
              </NavKnop>
              <NavKnop label="Vorige zet" onClick={() => ga(ply - 1)} disabled={ply === 0}>
                <ChevronLeft className="h-4 w-4" />
              </NavKnop>
              <NavKnop label="Volgende zet" onClick={() => ga(ply + 1)} disabled={ply >= zetten.length}>
                <ChevronRight className="h-4 w-4" />
              </NavKnop>
              <NavKnop label="Einde" onClick={() => ga(zetten.length)} disabled={ply >= zetten.length}>
                <ChevronLast className="h-4 w-4" />
              </NavKnop>
              <NavKnop label="Bord omdraaien" onClick={() => setGedraaid((g) => !g)}>
                <Repeat className="h-4 w-4" />
              </NavKnop>
            </div>
          </div>

          {/* Zetten en partijen */}
          <div className="min-w-0 space-y-3">
            <OpeningRegel opening={opening} />
            <EngineLijnen resultaat={engine} fen={huidigeFen} aan={engineAan} onWissel={wisselEngine} />
            <Lijn zetten={zetten} ply={ply} onGa={ga} />

            <div className="overflow-hidden rounded-lg border border-border/60 bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-2 text-xs text-muted-foreground">
                <div className="inline-flex overflow-hidden rounded-md border border-border" role="group" aria-label="Partijen">
                  {(
                    [
                      ["eigen", "Mijn partijen", User],
                      ["masters", "Masterpartijen", Trophy],
                    ] as const
                  ).map(([b, label, Icoon]) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBron(b)}
                      aria-pressed={bron === b}
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium transition-colors ${
                        bron === b ? "bg-mainAccent text-white" : "bg-surface text-textColor hover:bg-neutral-50"
                      }`}
                    >
                      <Icoon className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>
                {verouderd && (
                  <span className="ml-auto flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    laden…
                  </span>
                )}
                {weergave && !verouderd && (
                  <span>
                    {telling(weergave.totaal.aantal)} {weergave.totaal.aantal === 1 ? "partij" : "partijen"} in deze
                    stelling
                  </span>
                )}
              </div>
              {!weergave ? (
                <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                  {mastersFout
                    ? "De masterdatabank is even niet bereikbaar. Probeer het later opnieuw."
                    : mastersLaden
                      ? "Masterpartijen laden…"
                      : ""}
                </p>
              ) : weergave.zetten.length === 0 ? (
                <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                  {bron === "masters" ? (
                    "Geen masterpartijen in deze stelling."
                  ) : verwerkt.length === 0 ? (
                    <>
                      Je hebt nog geen partijen ingevoerd. Voer de notatie van een partij in via de{" "}
                      <Link href="/partijen" className="text-mainAccent underline">
                        partijendatabase
                      </Link>
                      .
                    </>
                  ) : weergave.totaal.aantal === 0
                      ? "Deze stelling kwam nog niet voor in je partijen met deze filter."
                      : "Hier eindigden je partijen."}
                </p>
              ) : (
                <ul
                  className={`divide-y divide-border/60 transition-opacity ${verouderd ? "pointer-events-none opacity-40" : ""}`}
                  aria-busy={verouderd}
                >
                  {weergave.zetten.map((z) => (
                    <ZetRij key={z.san} zet={z} totaal={weergave.totaal.aantal} onKies={() => speel(z.san)} />
                  ))}
                </ul>
              )}
              {weergave && weergave.totaal.aantal > 0 && (
                <div className={`flex items-center gap-3 border-t border-border/60 bg-neutral-50 px-3 py-2 ${verouderd ? "opacity-40" : ""}`}>
                  <span className="w-14 shrink-0 text-xs font-medium text-muted-foreground">Totaal</span>
                  <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {telling(weergave.totaal.aantal)}
                  </span>
                  <ScoreBalk {...weergave.totaal} />
                </div>
              )}
            </div>

            {bron === "masters" && masters && masters.partijen.length > 0 && (
              <div className={verouderd ? "pointer-events-none opacity-40" : ""}>
                <MasterPartijen partijen={masters.partijen} kleur={kleur} />
              </div>
            )}

            {bron === "eigen" && stats.totaal.aantal > 0 && stats.totaal.aantal <= SPECIFIEK_GENOEG && (
              <div className="overflow-hidden rounded-lg border border-border/60 bg-surface">
                <div className="border-b border-border/60 px-3 py-2 text-xs text-muted-foreground">
                  Partijen in deze stelling
                </div>
                <ul className="divide-y divide-border/60">
                  {stats.treffers.map(({ partij: p, ply: pPly, volgende }) => (
                    <li key={p.partij.game_id}>
                      <Link
                        href={`/partijen/${p.partij.game_id}?ply=${pPly}`}
                        className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-neutral-50"
                      >
                        <span className="w-[62px] shrink-0 text-xs text-muted-foreground">
                          {new Date(p.partij.datum).toLocaleDateString("nl-BE", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "2-digit",
                          })}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-textColor">
                            {p.tegenstander?.naam ?? "Onbekend"}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {p.partij.toernooi.naam}
                            {p.partij.toernooi.class_name ? ` · ${p.partij.toernooi.class_name}` : ""} ·{" "}
                            {rondeLabel(p.partij.ronde)}
                            {volgende ? ` · verder met ${volgende}` : ""}
                          </span>
                        </span>
                        <UitkomstLabel uitkomst={p.uitkomst} />
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** Wit = gewonnen, grijs = remise, zwart = verloren (vanuit jouw standpunt). */
function ScoreBalk({ aantal, winst, remise, verlies }: { aantal: number; winst: number; remise: number; verlies: number }) {
  const delen = [
    { n: winst, label: "gewonnen", klas: "bg-[#ffffff] text-[#1f2937]" },
    { n: remise, label: "remise", klas: "bg-[#9ca3af] text-[#ffffff]" },
    { n: verlies, label: "verloren", klas: "bg-[#1f2937] text-[#ffffff]" },
  ]
  const titel = delen.map((d) => `${pct(d.n, aantal)}% ${d.label}`).join(" · ")
  return (
    <div
      className="flex h-5 min-w-0 flex-1 overflow-hidden rounded border border-[#9ca3af] text-[11px] font-medium tabular-nums"
      title={titel}
      aria-label={titel}
    >
      {delen.map(
        (d) =>
          d.n > 0 && (
            <span
              key={d.label}
              className={`flex items-center justify-center overflow-hidden whitespace-nowrap ${d.klas}`}
              style={{ width: `${(d.n / aantal) * 100}%` }}
            >
              {/* Percentage enkel tonen als het past */}
              {d.n / aantal >= 0.12 ? `${pct(d.n, aantal)}%` : ""}
            </span>
          ),
      )}
    </div>
  )
}

function ZetRij({ zet, totaal, onKies }: { zet: ZetStatistiek; totaal: number; onKies: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onKies}
        className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-neutral-50"
        title={`Speel ${zet.san}`}
      >
        <span className="w-14 shrink-0 font-mono text-sm font-semibold text-textColor">{zet.san}</span>
        <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
          {telling(zet.aantal)}
          <span className="sr-only"> partijen</span>
        </span>
        <span className="hidden w-9 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground sm:inline">
          {pct(zet.aantal, totaal)}%
        </span>
        <ScoreBalk {...zet} />
      </button>
    </li>
  )
}

function UitkomstLabel({ uitkomst }: { uitkomst: Uitkomst }) {
  const info = {
    winst: { tekst: "Winst", kleur: "text-green-600" },
    remise: { tekst: "Remise", kleur: "text-[#eab308]" },
    verlies: { tekst: "Verlies", kleur: "text-red-600" },
  }[uitkomst]
  return <span className={`w-14 shrink-0 text-right text-xs font-semibold ${info.kleur}`}>{info.tekst}</span>
}

/** Bekendste masterpartijen in de stelling, met een link naar Lichess. */
function MasterPartijen({ partijen, kleur }: { partijen: MasterStatistiek["partijen"]; kleur: Kleur }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border/60 bg-surface">
      <div className="border-b border-border/60 px-3 py-2 text-xs text-muted-foreground">Bekende masterpartijen</div>
      <ul className="divide-y divide-border/60">
        {partijen.map((p) => {
          const uitslag = p.winnaar === "wit" ? "1-0" : p.winnaar === "zwart" ? "0-1" : "½-½"
          const uitkomst: Uitkomst =
            p.winnaar === null ? "remise" : (p.winnaar === "wit") === (kleur === "w") ? "winst" : "verlies"
          return (
            <li key={p.id}>
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-neutral-50"
              >
                <span className="w-[62px] shrink-0 text-xs text-muted-foreground">{p.jaar}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-textColor">
                    <span className="font-medium">{p.wit.name}</span>{" "}
                    <span className="text-xs text-muted-foreground">({p.wit.rating})</span>
                  </span>
                  <span className="block truncate text-sm text-textColor">
                    <span className="font-medium">{p.zwart.name}</span>{" "}
                    <span className="text-xs text-muted-foreground">({p.zwart.rating})</span>
                  </span>
                </span>
                <span
                  className={`w-12 shrink-0 text-right text-xs font-semibold tabular-nums ${
                    { winst: "text-green-600", remise: "text-[#eab308]", verlies: "text-red-600" }[uitkomst]
                  }`}
                  title={`Uitslag ${uitslag}`}
                >
                  {uitslag}
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** De gespeelde lijn, klikbaar per zet. */
function Lijn({ zetten, ply, onGa }: { zetten: string[]; ply: number; onGa: (n: number) => void }) {
  if (zetten.length === 0) return null
  return (
    <div className="flex flex-wrap gap-x-1 gap-y-0.5 px-1 text-sm">
      {zetten.map((san, i) => (
        <span key={i} className="inline-flex items-center">
          {i % 2 === 0 && <span className="mr-0.5 text-xs text-muted-foreground">{i / 2 + 1}.</span>}
          <button
            type="button"
            onClick={() => onGa(i + 1)}
            className={`rounded px-1 font-mono ${
              ply === i + 1 ? "bg-mainAccent text-white" : i + 1 > ply ? "text-muted-foreground" : "text-textColor"
            } hover:bg-mainAccent/20`}
          >
            {san}
          </button>
        </span>
      ))}
    </div>
  )
}

/** Zoekbalk om optioneel één tegenstander te kiezen. */
function TegenstanderKiezer({
  opties,
  gekozen,
  onKies,
  disabled,
}: {
  opties: { user_id: number; naam: string; aantal: number }[]
  gekozen: number | null
  onKies: (id: number | null) => void
  disabled?: boolean
}) {
  const [zoek, setZoek] = useState("")
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const klik = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", klik)
    return () => document.removeEventListener("mousedown", klik)
  }, [])

  const gekozenOptie = opties.find((o) => o.user_id === gekozen)
  const q = zoek.trim().toLowerCase()
  const resultaten = opties.filter((o) => !q || o.naam.toLowerCase().includes(q)).slice(0, 12)

  if (gekozenOptie) {
    return (
      <span className="inline-flex h-9 items-center gap-1.5 rounded-md border border-mainAccent/40 bg-mainAccent/10 pl-3 pr-1 text-sm text-textColor">
        Tegen {gekozenOptie.naam}
        <button
          type="button"
          onClick={() => {
            onKies(null)
            setZoek("")
          }}
          className="rounded p-1 text-muted-foreground hover:text-mainAccent"
          aria-label="Tegenstander wissen"
          title="Tegenstander wissen"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </span>
    )
  }

  return (
    <div ref={ref} className="relative min-w-[220px] flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={zoek}
        onChange={(e) => {
          setZoek(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && resultaten[0]) {
            onKies(resultaten[0].user_id)
            setOpen(false)
          } else if (e.key === "Escape") setOpen(false)
        }}
        placeholder="Tegen een speler (optioneel)"
        className="h-9 pl-8"
        disabled={disabled}
        aria-label="Tegenstander zoeken"
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-surface py-1 shadow-lg">
          {resultaten.length === 0 ? (
            <li className="px-3 py-2 text-xs text-muted-foreground">
              {opties.length === 0 ? "Nog geen tegenstanders met deze kleur." : "Geen tegenstander gevonden."}
            </li>
          ) : (
            resultaten.map((o) => (
              <li key={o.user_id}>
                <button
                  type="button"
                  onClick={() => {
                    onKies(o.user_id)
                    setOpen(false)
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm hover:bg-neutral-50"
                >
                  <span className="truncate">{o.naam}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {o.aantal} {o.aantal === 1 ? "partij" : "partijen"}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}

function NavKnop({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-8 w-9 px-0"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  )
}
