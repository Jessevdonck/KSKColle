"use client"

import { useCallback, useMemo } from "react"
import useSWR from "swr"
import { getAll } from "@/app/api/index"
import { DEFAULT_SWR_OPTIONS } from "./swrConfig"

/* -------------------------------------------------------------------------- */
/*  Links naar spelersprofielen (/profile/voornaam_achternaam)                */
/*                                                                            */
/*  Iedereen in de database heeft een publiek profiel. De frontend haalt één  */
/*  keer de lijst met namen op (/users/profile-names) en linkt een naam enkel  */
/*  als er effectief een profiel bij hoort. Gebruik <PlayerLink /> om namen   */
/*  te tonen; die regelt dit automatisch.                                      */
/* -------------------------------------------------------------------------- */

export type ProfileName = { voornaam: string; achternaam: string }

/** URL-slug zoals de profielpagina hem verwacht. */
export const profileSlug = (voornaam: string, achternaam: string) =>
  `${voornaam.trim().toLowerCase()}_${achternaam.trim().toLowerCase()}`.replace(/\s+/g, "_")

export const profileUrl = (voornaam: string, achternaam: string) => `/profile/${profileSlug(voornaam, achternaam)}`

/** Hoofdletter-, accent- en spatie-ongevoelige vorm van een naam, voor vergelijkingen. */
export const normalizeName = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9'\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()

/** Kandidaat-volgordes van een vrije naam: "Voornaam Achternaam", "Achternaam Voornaam", "Achternaam, Voornaam". */
function nameCandidates(raw: string): string[] {
  const out: string[] = []
  if (raw.includes(",")) {
    const [last, ...rest] = raw.split(",")
    out.push(normalizeName(`${rest.join(" ")} ${last}`))
  }
  const tokens = normalizeName(raw).split(" ").filter(Boolean)
  for (let i = 0; i < tokens.length; i++) {
    out.push([...tokens.slice(i), ...tokens.slice(0, i)].join(" "))
  }
  return out
}

const PROFILE_NAMES_KEY = "users/profile-names"
const PROFILE_NAMES_SWR_OPTIONS = { ...DEFAULT_SWR_OPTIONS, dedupingInterval: 10 * 60_000 } as const

/** Namenlijst van alle profielen + opzoekfuncties. Eén gedeelde request voor de hele site. */
export function useProfileNames() {
  const { data, isLoading } = useSWR<ProfileName[]>(
    PROFILE_NAMES_KEY,
    () => getAll(PROFILE_NAMES_KEY),
    PROFILE_NAMES_SWR_OPTIONS
  )

  const index = useMemo(() => {
    const byName = new Map<string, ProfileName>()
    const bySlug = new Map<string, ProfileName>()
    for (const p of data ?? []) {
      if (!p?.voornaam || !p?.achternaam) continue
      const key = normalizeName(`${p.voornaam} ${p.achternaam}`)
      if (!byName.has(key)) byName.set(key, p)
      const slug = profileSlug(p.voornaam, p.achternaam)
      if (!bySlug.has(slug)) bySlug.set(slug, p)
    }
    return { byName, bySlug }
  }, [data])

  /** Zoek het profiel bij een losse naam (bv. "Jan Peeters" of "Peeters, Jan"). */
  const findByName = useCallback(
    (name: string | null | undefined): ProfileName | null => {
      if (!name?.trim()) return null
      for (const c of nameCandidates(name)) {
        const hit = index.byName.get(c)
        if (hit) return hit
      }
      return null
    },
    [index]
  )

  /** Zoek het profiel bij voor- en achternaam. */
  const find = useCallback(
    (voornaam: string | null | undefined, achternaam: string | null | undefined): ProfileName | null => {
      if (!voornaam?.trim() || !achternaam?.trim()) return null
      return index.byName.get(normalizeName(`${voornaam} ${achternaam}`)) ?? null
    },
    [index]
  )

  /** Zoek het profiel bij een URL-slug (vangt ook voornamen met een spatie op). */
  const findBySlug = useCallback(
    (slug: string | null | undefined): ProfileName | null => {
      if (!slug) return null
      return index.bySlug.get(decodeURIComponent(slug).toLowerCase()) ?? null
    },
    [index]
  )

  return { loaded: Boolean(data), isLoading, names: data, find, findByName, findBySlug }
}
