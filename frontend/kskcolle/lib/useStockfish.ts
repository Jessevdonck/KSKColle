"use client"

import { useEffect, useRef, useState } from "react"
import { Chess } from "chess.js"

// Stockfish 19 "lite single-threaded" (WASM, ~1,8 MB) draait in een web worker in de
// browser zelf: geen serverbelasting en geen speciale headers nodig. De engine wordt pas
// geladen wanneer ze aanstaat, en analyseert enkel de stelling die op het bord staat.
const ENGINE_URL = "/engine/stockfish-19-lite-single.js"
const MULTI_PV = 3
const MAX_DIEPTE = 20
const TOON_INTERVAL = 250 // ms

export type EngineScore = { type: "cp" | "mate"; waarde: number } // steeds vanuit wit bekeken

export type EngineLijn = {
  multipv: number
  score: EngineScore
  diepte: number
  zetten: string[] // SAN
}

export type EngineStatus = "uit" | "laden" | "denken" | "klaar" | "fout" | "einde"

export type EngineResultaat = {
  status: EngineStatus
  diepte: number
  lijnen: EngineLijn[]
  eindeTekst?: string
}

const LEEG: EngineResultaat = { status: "uit", diepte: 0, lijnen: [] }

function uciNaarSan(fen: string, uci: string[], max = 10): string[] {
  const chess = new Chess(fen)
  const uit: string[] = []
  for (const z of uci.slice(0, max)) {
    try {
      const zet = chess.move({ from: z.slice(0, 2), to: z.slice(2, 4), promotion: z[4] })
      uit.push(zet.san)
    } catch {
      break
    }
  }
  return uit
}

function eindeVanPartij(fen: string): string | null {
  try {
    const chess = new Chess(fen)
    if (chess.isCheckmate()) return chess.turn() === "w" ? "Zwart geeft mat" : "Wit geeft mat"
    if (chess.isStalemate()) return "Pat"
    if (chess.isInsufficientMaterial()) return "Onvoldoende materiaal"
    return null
  } catch {
    return "Ongeldige stelling"
  }
}

export function useStockfish(fen: string, aan: boolean): EngineResultaat {
  const workerRef = useRef<Worker | null>(null)
  const klaarRef = useRef(false) // engine heeft "readyok" gestuurd
  const zoektRef = useRef(false) // er loopt een zoektocht
  const zoekFenRef = useRef<string | null>(null) // stelling van de lopende zoektocht
  const wachtendRef = useRef<string | null>(null) // volgende te analyseren stelling
  const lijnenRef = useRef<Map<number, EngineLijn>>(new Map())
  const [resultaat, setResultaat] = useState<EngineResultaat>(LEEG)
  // De engine stuurt tientallen regels per seconde. Die tonen we hooguit om de
  // TOON_INTERVAL ms, anders rendert de hele pagina continu en voelt alles traag aan.
  const ruweLijnenRef = useRef<Map<number, { multipv: number; diepte: number; score: EngineScore; pv: string[] }>>(new Map())
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  const start = (w: Worker, f: string) => {
    zoektRef.current = true
    zoekFenRef.current = f
    lijnenRef.current = new Map()
    ruweLijnenRef.current = new Map()
    stopTimer()
    setResultaat({ status: "denken", diepte: 0, lijnen: [] })
    w.postMessage(`position fen ${f}`)
    w.postMessage(`go depth ${MAX_DIEPTE}`)
  }

  // Engine aan- en afzetten
  useEffect(() => {
    if (!aan) return
    let w: Worker
    try {
      w = new Worker(ENGINE_URL)
    } catch {
      setResultaat({ status: "fout", diepte: 0, lijnen: [] })
      return
    }
    workerRef.current = w
    klaarRef.current = false
    zoektRef.current = false
    setResultaat({ status: "laden", diepte: 0, lijnen: [] })

    w.onmessage = (e: MessageEvent) => {
      const regel = typeof e.data === "string" ? e.data : ""
      if (regel === "uciok") {
        w.postMessage(`setoption name MultiPV value ${MULTI_PV}`)
        w.postMessage("isready")
      } else if (regel === "readyok") {
        if (klaarRef.current) return
        klaarRef.current = true
        if (wachtendRef.current) {
          const f = wachtendRef.current
          wachtendRef.current = null
          start(w, f)
        }
      } else if (regel.startsWith("bestmove")) {
        zoektRef.current = false
        // Laatste stand meteen tonen
        if (timerRef.current) {
          stopTimer()
          toon()
        }
        if (wachtendRef.current) {
          const f = wachtendRef.current
          wachtendRef.current = null
          start(w, f)
        } else {
          setResultaat((r) => ({ ...r, status: "klaar" }))
        }
      } else if (regel.startsWith("info") && regel.includes(" pv ") && !wachtendRef.current) {
        const f = zoekFenRef.current
        if (!f) return
        const diepte = Number(/ depth (\d+)/.exec(regel)?.[1] ?? 0)
        const multipv = Number(/ multipv (\d+)/.exec(regel)?.[1] ?? 1)
        const sc = / score (cp|mate) (-?\d+)/.exec(regel)
        const pv = / pv (.+)$/.exec(regel)?.[1]?.trim().split(/\s+/) ?? []
        if (!sc || pv.length === 0) return
        const zwartAanZet = f.split(" ")[1] === "b"
        const ruw = Number(sc[2])
        ruweLijnenRef.current.set(multipv, {
          multipv,
          diepte,
          score: { type: sc[1] as "cp" | "mate", waarde: zwartAanZet ? -ruw : ruw },
          pv,
        })
        timerRef.current ??= setTimeout(() => {
          timerRef.current = null
          toon()
        }, TOON_INTERVAL)
      }
    }

    // Verzamelde engineregels omzetten naar lijnen (in SAN) en tonen
    const toon = () => {
      const f = zoekFenRef.current
      if (!f || wachtendRef.current) return
      for (const l of ruweLijnenRef.current.values()) {
        lijnenRef.current.set(l.multipv, { multipv: l.multipv, diepte: l.diepte, score: l.score, zetten: uciNaarSan(f, l.pv) })
      }
      ruweLijnenRef.current = new Map()
      const diepte = Math.max(0, ...[...lijnenRef.current.values()].map((l) => l.diepte))
      // Lijnen van een lagere diepte die niet meer bijgewerkt worden, weglaten
      const lijnen = [...lijnenRef.current.values()]
        .filter((l) => l.diepte >= diepte - 1)
        .sort((a, b) => a.multipv - b.multipv)
      setResultaat({ status: zoektRef.current ? "denken" : "klaar", diepte, lijnen })
    }
    w.onerror = () => setResultaat({ status: "fout", diepte: 0, lijnen: [] })
    w.postMessage("uci")

    return () => {
      stopTimer()
      w.terminate()
      workerRef.current = null
      klaarRef.current = false
      zoektRef.current = false
      zoekFenRef.current = null
      wachtendRef.current = null
      setResultaat(LEEG)
    }
  }, [aan])

  // Nieuwe stelling analyseren (de vorige zoektocht wordt eerst gestopt)
  useEffect(() => {
    if (!aan) return
    const einde = eindeVanPartij(fen)
    const w = workerRef.current
    if (einde) {
      wachtendRef.current = null
      if (w && zoektRef.current) w.postMessage("stop")
      zoekFenRef.current = null
      const mat = einde.includes("mat")
      setResultaat({
        status: "einde",
        diepte: 0,
        eindeTekst: einde,
        lijnen: mat
          ? [{ multipv: 1, diepte: 0, zetten: [], score: { type: "mate", waarde: einde.startsWith("Wit") ? 0.5 : -0.5 } }]
          : [{ multipv: 1, diepte: 0, zetten: [], score: { type: "cp", waarde: 0 } }],
      })
      return
    }
    if (!w || !klaarRef.current) {
      wachtendRef.current = fen
      return
    }
    if (zoektRef.current) {
      wachtendRef.current = fen
      stopTimer() // lijnen van de vorige stelling niet meer tonen
      w.postMessage("stop")
    } else {
      start(w, fen)
    }
  }, [fen, aan])

  return resultaat
}

/** Score als tekst, vanuit wit: "+1.3", "-0.4", "#3", "#-2". */
export function scoreTekst(s: EngineScore): string {
  if (s.type === "mate") {
    if (Math.abs(s.waarde) < 1) return s.waarde > 0 ? "1-0" : "0-1"
    return `#${s.waarde > 0 ? "" : "-"}${Math.abs(s.waarde)}`
  }
  const p = s.waarde / 100
  return `${p > 0 ? "+" : ""}${p.toFixed(1)}`
}

/** Aandeel van de balk voor wit, 0..100 (zelfde soort curve als de grote schaaksites). */
export function witPercentage(s: EngineScore): number {
  if (s.type === "mate") return s.waarde > 0 ? 100 : 0
  const kans = 2 / (1 + Math.exp(-0.00368208 * s.waarde)) - 1
  return Math.max(3, Math.min(97, 50 + 50 * kans))
}
