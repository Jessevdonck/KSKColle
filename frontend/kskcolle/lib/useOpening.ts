"use client"

import { useEffect, useMemo, useState } from "react"

/** ECO-code en naam van een opening, bv. ["B90", "Sicilian Defense: Najdorf Variation"] */
export type Opening = { eco: string; naam: string }

type Databank = Record<string, [string, string]>

// Eén keer laden per bezoek; gegenereerd met scripts/genereer-openingen.mjs
let databankBelofte: Promise<Databank | null> | null = null
const laadDatabank = () => {
  databankBelofte ??= fetch("/openings/openings.json")
    .then((r) => (r.ok ? (r.json() as Promise<Databank>) : null))
    .catch(() => {
      databankBelofte = null // volgende keer opnieuw proberen
      return null
    })
  return databankBelofte
}

/** Stukken, aan zet en rokade: zelfde sleutel als in de databank (en passant telt niet mee). */
const sleutel = (fen: string) => fen.split(" ").slice(0, 3).join(" ")

/**
 * Geeft de opening van de meest recente stelling in `stellingen` die in de databank staat.
 * `stellingen` is de reeks FEN's van de beginstelling tot de stelling op het bord. Zodra de
 * partij uit de theorie gaat, blijft zo de meest specifieke herkende variant staan.
 */
export function useOpening(stellingen: string[]): Opening | null {
  const [databank, setDatabank] = useState<Databank | null>(null)

  useEffect(() => {
    let actief = true
    laadDatabank().then((d) => {
      if (actief) setDatabank(d)
    })
    return () => {
      actief = false
    }
  }, [])

  return useMemo(() => {
    if (!databank) return null
    for (let i = stellingen.length - 1; i >= 0; i--) {
      const treffer = databank[sleutel(stellingen[i])]
      if (treffer) return { eco: treffer[0], naam: treffer[1] }
    }
    return null
  }, [databank, stellingen])
}
