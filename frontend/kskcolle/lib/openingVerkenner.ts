import { Chess } from "chess.js"
import type { VerkennerPartij } from "@/data/partij"
import { START_FEN } from "./partijPgn"

/**
 * Openingsverkenner: welke zetten speelde je vanuit een stelling, en hoe liep het af?
 *
 * Stellingen worden vergeleken op stukken, aan zet en rokaderechten (zelfde sleutel als de
 * openingsnamen), zodat zetomkeringen ook meetellen.
 */

export type Kleur = "w" | "b"
export type Uitkomst = "winst" | "remise" | "verlies"

export const stellingSleutel = (fen: string) => fen.split(" ").slice(0, 3).join(" ")

export interface VerwerktePartij {
  partij: VerkennerPartij
  mijnKleur: Kleur
  tegenstander: { user_id: number; naam: string | null } | null
  uitkomst: Uitkomst
  /** Per stelling (eerste keer dat ze voorkwam): de volgende zet en het aantal halve zetten tot daar */
  stellingen: Map<string, { volgende: string | null; ply: number }>
}

/** Uitkomst vanuit het standpunt van de speler met kleur `kleur`. */
export const uitkomstVoor = (result: string | null | undefined, kleur: Kleur): Uitkomst => {
  const r = (result ?? "").replace(/\s+/g, "")
  if (r.startsWith("1-0")) return kleur === "w" ? "winst" : "verlies"
  if (r.startsWith("0-1")) return kleur === "b" ? "winst" : "verlies"
  return "remise"
}

/** Zetten uit de PGN halen. Ongeldige notaties en partijen vanuit een andere beginstelling vallen weg. */
export function verwerkPartijen(partijen: VerkennerPartij[], userId: number): VerwerktePartij[] {
  const uit: VerwerktePartij[] = []
  for (const partij of partijen) {
    const chess = new Chess()
    try {
      chess.loadPgn(partij.pgn.trim())
    } catch {
      continue
    }
    const zetten = chess.history({ verbose: true })
    const startFen = zetten[0]?.before ?? START_FEN
    if (stellingSleutel(startFen) !== stellingSleutel(START_FEN)) continue

    const stellingen = new Map<string, { volgende: string | null; ply: number }>()
    const fens = [startFen, ...zetten.map((z) => z.after)]
    fens.forEach((fen, i) => {
      const k = stellingSleutel(fen)
      if (!stellingen.has(k)) stellingen.set(k, { volgende: zetten[i]?.san ?? null, ply: i })
    })

    const mijnKleur: Kleur = partij.wit.user_id === userId ? "w" : "b"
    const tegenstander = mijnKleur === "w" ? partij.zwart : partij.wit
    uit.push({ partij, mijnKleur, tegenstander, uitkomst: uitkomstVoor(partij.result, mijnKleur), stellingen })
  }
  return uit
}

export interface ZetStatistiek {
  san: string
  aantal: number
  winst: number
  remise: number
  verlies: number
}

export interface Treffer {
  partij: VerwerktePartij
  /** Aantal halve zetten tot de stelling in deze partij (om er rechtstreeks naartoe te springen) */
  ply: number
  volgende: string | null
}

/** Partijen die door de stelling `fen` gingen, en per volgende zet de score. */
export function statistieken(partijen: VerwerktePartij[], fen: string) {
  const k = stellingSleutel(fen)
  const treffers: Treffer[] = []
  const perZet = new Map<string, ZetStatistiek>()
  const totaal = { aantal: 0, winst: 0, remise: 0, verlies: 0 }

  for (const p of partijen) {
    const s = p.stellingen.get(k)
    if (!s) continue
    treffers.push({ partij: p, ply: s.ply, volgende: s.volgende })
    totaal.aantal++
    totaal[p.uitkomst]++
    if (!s.volgende) continue
    const z = perZet.get(s.volgende) ?? { san: s.volgende, aantal: 0, winst: 0, remise: 0, verlies: 0 }
    z.aantal++
    z[p.uitkomst]++
    perZet.set(s.volgende, z)
  }

  const zetten = [...perZet.values()].sort(
    (a, b) => b.aantal - a.aantal || b.winst - a.winst || a.san.localeCompare(b.san),
  )
  return { treffers, zetten, totaal }
}
