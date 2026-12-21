"use client"

import { Chess } from "chess.js"
import type { Annotatie } from "./partijPgn"

// Automatisch markeren: Stockfish analyseert elke stelling van de partij in een eigen web
// worker (los van de engine naast het bord) en op basis van het verlies aan winstkans per
// zet worden blunders, dubieuze zetten, enige zetten en briljante offers gemarkeerd.

const ENGINE_URL = "/engine/stockfish-19-lite-single.js"
// Diepte 14 is in de browser ~5x sneller dan 16 en ruim voldoende voor clubpartijen
const DIEPTE = 14
// Enkel een vangnet: diepte 14 altijd afmaken, anders vindt de engine een mat soms net niet
const MAX_MS_PER_STELLING = 3000

/** PGN-header die bijhoudt tot welke halve zet de partij al automatisch gemarkeerd werd. */
export const AUTO_HEADER = "AutoMarkering"

type Lijn = { score: { type: "cp" | "mate"; waarde: number }; pv: string[] } // score vanuit de speler aan zet
type Analyse = { lijnen: Lijn[]; einde?: "mat" | "pat" }

/** Winstkans (0..100) voor de speler aan zet, zelfde curve als de evaluatiebalk. */
const winstkans = (s: Lijn["score"]) => {
  if (s.type === "mate") return s.waarde > 0 ? 100 : 0
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * s.waarde)) - 1)
}

const WAARDE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
/** Materiaalbalans vanuit `kleur`. */
const balans = (chess: Chess, kleur: "w" | "b") => {
  let b = 0
  for (const rij of chess.board())
    for (const stuk of rij) if (stuk) b += (stuk.color === kleur ? 1 : -1) * WAARDE[stuk.type]
  return b
}

const uciZet = (chess: Chess, uci: string) => {
  try {
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
}

/** Analyseert de stellingen één voor één in een eigen worker. */
async function analyseerStellingen(
  fens: string[],
  onVoortgang: (klaar: number, analyses: Analyse[]) => void,
  signal: AbortSignal,
): Promise<Analyse[]> {
  const w = new Worker(ENGINE_URL)
  const stop = () => w.terminate()
  signal.addEventListener("abort", stop)

  let luisteraar: ((regel: string) => void) | null = null
  w.onmessage = (e: MessageEvent) => {
    if (typeof e.data === "string") luisteraar?.(e.data)
  }
  const wachtOp = (prefix: string, opInfo?: (regel: string) => void) =>
    new Promise<string>((resolve, reject) => {
      w.onerror = () => reject(new Error("Engine kon niet starten"))
      signal.addEventListener("abort", () => reject(new DOMException("Gestopt", "AbortError")))
      luisteraar = (regel) => {
        if (regel.startsWith(prefix)) resolve(regel)
        else opInfo?.(regel)
      }
    })

  try {
    const uciOk = wachtOp("uciok")
    w.postMessage("uci")
    await uciOk
    w.postMessage("setoption name MultiPV value 2")
    const klaar = wachtOp("readyok")
    w.postMessage("isready")
    await klaar

    const uit: Analyse[] = []
    for (let i = 0; i < fens.length; i++) {
      const fen = fens[i]
      const chess = new Chess(fen)
      if (chess.isCheckmate()) uit.push({ lijnen: [], einde: "mat" })
      else if (chess.isStalemate() || chess.isInsufficientMaterial()) uit.push({ lijnen: [], einde: "pat" })
      else {
        const lijnen = new Map<number, Lijn>()
        const klaarMetZoeken = wachtOp("bestmove", (regel) => {
          if (!regel.startsWith("info") || !regel.includes(" pv ")) return
          const sc = / score (cp|mate) (-?\d+)/.exec(regel)
          const pv = / pv (.+)$/.exec(regel)?.[1]?.trim().split(/\s+/)
          if (!sc || !pv?.length) return
          const multipv = Number(/ multipv (\d+)/.exec(regel)?.[1] ?? 1)
          lijnen.set(multipv, { score: { type: sc[1] as "cp" | "mate", waarde: Number(sc[2]) }, pv })
        })
        w.postMessage(`position fen ${fen}`)
        w.postMessage(`go depth ${DIEPTE} movetime ${MAX_MS_PER_STELLING}`)
        await klaarMetZoeken
        uit.push({ lijnen: [...lijnen.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l) })
      }
      onVoortgang(i + 1, uit)
    }
    return uit
  } finally {
    signal.removeEventListener("abort", stop)
    w.terminate()
  }
}

/** Markering voor één zet, op basis van de analyse vóór en na de zet. */
function beoordeel(fenVoor: string, uci: string, voor: Analyse, na: Analyse, vorigeNaar: string | null): Annotatie {
  const beste = voor.lijnen[0]
  if (!beste) return ""
  const kansBeste = winstkans(beste.score)
  // Winstkans na de zet, vanuit de speler die de zet deed
  // Was de gespeelde zet een van de lijnen van de engine? Dan die score gebruiken: ze komt uit
  // dezelfde zoektocht als de beste zet. Een aparte analyse van de stelling erna kan door het
  // horizon-effect iets anders zien (bv. een mat die net buiten bereik valt) en zou de beste
  // zet dan onterecht als dubieus markeren.
  const eigenLijn = voor.lijnen.find((l) => l.pv[0] === uci)
  const kansNa = na.einde === "mat"
    ? 100
    : na.einde === "pat"
      ? 50
      : eigenLijn
        ? winstkans(eigenLijn.score)
        : na.lijnen[0]
          ? 100 - winstkans(na.lijnen[0].score)
          : null
  if (kansNa === null) return ""
  const verlies = Math.max(0, kansBeste - kansNa)

  if (verlies >= 30) return "??"
  if (verlies >= 10) return "?!"
  if (verlies >= 2) return ""

  const chess = new Chess(fenVoor)
  const kleur = chess.turn()
  const aantalZetten = chess.moves().length
  const zet = uciZet(chess, uci)
  if (!zet || aantalZetten <= 1) return ""

  // Briljant: een (goede) zet die materiaal offert, in een stelling die nog niet volledig gewonnen was
  // (een offer dat naar mat leidt, telt altijd)
  const naarMat = beste.score.type === "mate" && beste.score.waarde > 0
  if ((kansBeste <= 95 || naarMat) && kansNa >= 45 && na.lijnen[0]) {
    const balansVoor = balans(new Chess(fenVoor), kleur)
    const vervolg = new Chess(zet.after)
    const pv = na.lijnen[0].pv
    let offer = pv.length >= 1
    for (let i = 0; i < Math.min(4, pv.length); i++) {
      if (!uciZet(vervolg, pv[i])) {
        offer = false
        break
      }
      // Na elke antwoordzet van de speler zelf (en na het eerste antwoord) moet er nog steeds
      // minstens 2 pionnen minder materiaal staan: anders was het gewoon een ruil
      if ((i === 0 || i % 2 === 1) && balans(vervolg, kleur) > balansVoor - 2) {
        offer = false
        break
      }
    }
    if (offer) return "!!"
  }

  // Enige zet: elke andere zet is een stuk slechter. Terugslaan na een slagwisseling telt niet.
  const tweede = voor.lijnen[1]
  const terugslaan = !!zet.captured && zet.to === vorigeNaar
  if (tweede && !terugslaan && !zet.san.includes("#") && kansNa >= 30 && kansBeste - winstkans(tweede.score) >= 25) return "!"

  return ""
}

export type AutoMarkeringResultaat = Map<number, Annotatie> // ply (1-based) → markering

/**
 * Analyseert de halve zetten `van`..`tot` (1-based) en geeft per halve zet een voorgestelde
 * markering terug (enkel de zetten die iets krijgen). `onZet` meldt elke beoordeelde zet
 * meteen, zodat de markering al getoond kan worden voor het hele blok klaar is.
 */
export async function autoMarkeer(
  startFen: string,
  zetten: { from: string; to: string; san: string; fen: string }[],
  van: number,
  tot: number,
  onVoortgang: (klaar: number, totaal: number) => void,
  signal: AbortSignal,
  onZet?: (ply: number, markering: Annotatie) => void,
): Promise<AutoMarkeringResultaat> {
  const fens = [startFen, ...zetten.map((z) => z.fen)]
  const teAnalyseren = fens.slice(van - 1, tot + 1)
  const uit: AutoMarkeringResultaat = new Map()

  // Zet p beoordelen zodra de stellingen vóór en na de zet geanalyseerd zijn
  const beoordeelZet = (p: number, analyses: Analyse[]) => {
    const z = zetten[p - 1]
    const promotie = /=([QRBN])/.exec(z.san)?.[1]?.toLowerCase() ?? ""
    const a = beoordeel(
      fens[p - 1],
      `${z.from}${z.to}${promotie}`,
      analyses[p - van],
      analyses[p - van + 1],
      p >= 2 ? zetten[p - 2].to : null,
    )
    if (a) uit.set(p, a)
    onZet?.(p, a)
  }

  onVoortgang(0, teAnalyseren.length)
  await analyseerStellingen(
    teAnalyseren,
    (k, analyses) => {
      if (k >= 2) beoordeelZet(van + k - 2, analyses)
      onVoortgang(k, teAnalyseren.length)
    },
    signal,
  )
  return uit
}
