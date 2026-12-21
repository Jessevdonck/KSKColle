"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { BookOpen, Compass, Lock, Search, ChevronRight } from "lucide-react"
import * as api from "../api/index.js"
import { useAuth } from "../contexts/auth"
import { Input } from "@/components/ui/input"
import type { PartijOverzicht } from "@/data/partij"
import { rondeLabel } from "@/data/partij"
import PlayerLink from "@/app/components/PlayerLink"

const uitslagVoor = (p: PartijOverzicht, userId: number) => {
  const r = (p.result ?? "").replace(/\s+/g, "")
  const wit = p.wit.user_id === userId
  if (r.startsWith("1-0")) return wit ? { tekst: "Winst", kleur: "text-green-600" } : { tekst: "Verlies", kleur: "text-red-600" }
  if (r.startsWith("0-1")) return wit ? { tekst: "Verlies", kleur: "text-red-600" } : { tekst: "Winst", kleur: "text-green-600" }
  return { tekst: "Remise", kleur: "text-[#eab308]" }
}

export default function PartijendatabasePage() {
  const { user, ready, isAuthed } = useAuth()
  const [zoek, setZoek] = useState("")
  const [enkelMetNotatie, setEnkelMetNotatie] = useState(false)
  // Login-status pas na het mounten gebruiken: de server kent de token (localStorage) niet
  const [gemount, setGemount] = useState(false)
  useEffect(() => setGemount(true), [])

  const { data: partijen, error, isLoading } = useSWR<PartijOverzicht[]>(
    // Sleutel per gebruiker: na uit- en inloggen nooit de cache van iemand anders tonen
    isAuthed && user ? ["partijen", user.user_id] : null,
    () => api.getMijnPartijen(),
  )

  const gefilterd = useMemo(() => {
    const q = zoek.trim().toLowerCase()
    return (partijen ?? []).filter((p) => {
      if (enkelMetNotatie && !p.heeft_notatie) return false
      if (!q) return true
      return [p.wit.naam, p.zwart?.naam, p.toernooi.naam, p.toernooi.class_name]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(q))
    })
  }, [partijen, zoek, enkelMetNotatie])

  const aantalMetNotatie = (partijen ?? []).filter((p) => p.heeft_notatie).length

  if (gemount && ready && !isAuthed) {
    return (
      <div className="mx-auto max-w-3xl px-3 py-10 text-center text-sm text-muted-foreground">
        Log in om je partijendatabase te bekijken.
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-3 py-4 md:px-4 md:py-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900 md:text-2xl">
            <BookOpen className="h-5 w-5 text-mainAccent" />
            Partijendatabase
          </h1>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="h-3 w-3" />
            Enkel jij en je tegenstander kunnen een ingevoerde partij zien en aanpassen.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Link
            href="/partijen/verkenner"
            className="inline-flex items-center gap-1.5 rounded-md border border-mainAccent/40 bg-mainAccent/10 px-3 py-1.5 text-sm font-medium text-mainAccent transition-colors hover:bg-mainAccent/20"
          >
            <Compass className="h-4 w-4" />
            Openingsverkenner
          </Link>
          {partijen && (
            <span className="text-xs text-muted-foreground">
              {aantalMetNotatie} van {partijen.length} partijen ingevoerd
            </span>
          )}
        </div>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={zoek}
            onChange={(e) => setZoek(e.target.value)}
            placeholder="Zoek op tegenstander of toernooi"
            className="h-9 pl-8"
          />
        </div>
        <label className="flex cursor-pointer select-none items-center gap-1.5 text-sm text-textColor">
          <input
            type="checkbox"
            checked={enkelMetNotatie}
            onChange={(e) => setEnkelMetNotatie(e.target.checked)}
            className="h-4 w-4 accent-[var(--main-accent)]"
          />
          Enkel ingevoerde partijen
        </label>
      </div>

      {(isLoading || !ready || !gemount) && <p className="py-6 text-center text-sm text-muted-foreground">Partijen laden…</p>}
      {error && <p className="py-6 text-center text-sm text-red-600">Je partijen konden niet geladen worden.</p>}

      {partijen && gefilterd.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {partijen.length === 0 ? "Je hebt nog geen gespeelde partijen." : "Geen partijen gevonden."}
        </p>
      )}

      {user && gefilterd.length > 0 && (
        <ul className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/60 bg-surface">
          {gefilterd.map((p) => {
            const uitslag = uitslagVoor(p, user.user_id)
            const ikWit = p.wit.user_id === user.user_id
            const tegenstander = ikWit ? p.zwart?.naam : p.wit.naam
            return (
              <li key={p.game_id}>
                <Link
                  href={`/partijen/${p.game_id}`}
                  className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-neutral-50"
                >
                  <span className="w-[62px] shrink-0 text-xs text-muted-foreground">
                    {new Date(p.datum).toLocaleDateString("nl-BE", { day: "2-digit", month: "2-digit", year: "2-digit" })}
                  </span>
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full border border-[#9ca3af] ${ikWit ? "bg-[#ffffff]" : "bg-[#1f2937]"}`}
                    title={ikWit ? "Jij speelde wit" : "Jij speelde zwart"}
                  />
                  <span className="min-w-0 flex-1">
                    <PlayerLink
                      name={tegenstander ?? "Onbekend"}
                      nested
                      className="block truncate text-sm font-medium text-textColor"
                    />
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.toernooi.naam}
                      {p.toernooi.class_name ? ` · ${p.toernooi.class_name}` : ""} · {rondeLabel(p.ronde)}
                    </span>
                  </span>
                  <span className={`w-14 shrink-0 text-right text-xs font-semibold ${uitslag.kleur}`}>{uitslag.tekst}</span>
                  {p.heeft_notatie ? (
                    <span className="w-[74px] shrink-0 rounded-full bg-mainAccent/10 px-2 py-0.5 text-center text-[11px] font-medium text-mainAccent">
                      Ingevoerd
                    </span>
                  ) : (
                    <span className="w-[74px] shrink-0 rounded-full border border-dashed border-border px-2 py-0.5 text-center text-[11px] text-muted-foreground">
                      Toevoegen
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
