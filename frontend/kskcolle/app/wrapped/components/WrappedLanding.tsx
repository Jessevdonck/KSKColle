"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Search, Sparkles } from "lucide-react"
import { useAuth } from "@/app/contexts/auth"
import { normalizeName, profileSlug, useProfileNames } from "@/lib/profileLinks"

/** Startpagina van de Wrapped: je eigen seizoen (ingelogd) of dat van een andere speler. */
export default function WrappedLanding() {
  const { user } = useAuth()
  const { names } = useProfileNames()
  const [query, setQuery] = useState("")

  const matches = useMemo(() => {
    const q = normalizeName(query)
    if (q.length < 2) return []
    return (names ?? [])
      .filter((n) => normalizeName(`${n.voornaam} ${n.achternaam}`).includes(q) || normalizeName(`${n.achternaam} ${n.voornaam}`).includes(q))
      .slice(0, 8)
  }, [names, query])

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-700 px-4 py-14 text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{ backgroundImage: "conic-gradient(#fff 25%, transparent 0 50%, #fff 0 75%, transparent 0)", backgroundSize: "64px 64px" }}
      />
      <div className="relative mx-auto flex max-w-xl flex-col items-center gap-6 text-center">
        <p className="text-6xl">♟️</p>
        <p className="text-sm font-bold uppercase tracking-[0.25em] text-white/70">KSK Colle</p>
        <h1 className="text-5xl font-black leading-none sm:text-6xl">Wrapped</h1>
        <p className="max-w-md text-lg font-semibold text-white/85">
          Je volledige schaakseizoen in één story: van de herfstcompetitie tot het zomertoernooi. Partijen, score, beste
          zege, rivalen en rating.
        </p>

        {user && (
          <Link
            href={`/wrapped/${profileSlug(user.voornaam, user.achternaam)}`}
            className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-lg font-black text-violet-900 shadow-xl transition hover:scale-105"
          >
            <Sparkles className="h-5 w-5" /> Bekijk mijn Wrapped
          </Link>
        )}

        <div className="w-full max-w-sm">
          <p className="mb-2 text-sm font-semibold text-white/75">{user ? "Of bekijk die van een andere speler" : "Zoek een speler"}</p>
          <div className="relative">
            <Search className="pointer-events-none absolute z-10 left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Naam van een speler…"
              className="w-full rounded-full border border-white/30 bg-white/10 py-3 pl-10 pr-4 font-semibold text-white placeholder:text-white/50 backdrop-blur focus:outline-none focus:ring-2 focus:ring-white/70"
            />
          </div>
          {matches.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-2xl bg-white text-left text-gray-900 shadow-xl">
              {matches.map((n) => (
                <li key={`${n.voornaam}_${n.achternaam}`}>
                  <Link
                    href={`/wrapped/${profileSlug(n.voornaam, n.achternaam)}`}
                    className="block px-4 py-2.5 font-semibold hover:bg-violet-50 hover:text-violet-800"
                  >
                    {n.voornaam} {n.achternaam}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
