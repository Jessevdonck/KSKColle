"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import useSWR from "swr"
import { X } from "lucide-react"
import { useAuth } from "../contexts/auth"
import { seasonLabel, seasonStartYear, seasonsWithGames } from "@/lib/wrapped"
import { fetchWrappedGames, fetchWrappedSeenSeason, markWrappedSeen, wrappedGamesKey, wrappedSeenKey } from "@/lib/wrappedData"

/**
 * Eenmalige melding voor ingelogde leden: hun Wrapped van het afgelopen seizoen staat klaar.
 * Verschijnt enkel als ze in dat seizoen partijen speelden, en nooit meer na "Bekijken" of het kruisje.
 * Dat "gezien" staat op de server (per account, op elk toestel); localStorage is enkel een snelle extra.
 */
export default function WrappedAnnouncement() {
  const { user } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const userId: number | undefined = user?.user_id
  const season = seasonStartYear(new Date()) - 1
  const [seen, setSeen] = useState(true)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    let local = false
    try {
      local = localStorage.getItem(wrappedSeenKey(userId, season)) === "1"
    } catch {
      /* geen localStorage: enkel de server beslist */
    }
    if (local) {
      // Al gezien op dit toestel; zorg dat de server het ook weet (bv. van voor deze functie bestond)
      setSeen(true)
      markWrappedSeen(season)
      return
    }
    fetchWrappedSeenSeason()
      .then((seenSeason) => {
        if (!cancelled) setSeen(seenSeason != null && seenSeason >= season)
      })
      .catch(() => {
        // Server onbereikbaar: liever geen melding dan er telkens een
        if (!cancelled) setSeen(true)
      })
    return () => {
      cancelled = true
    }
  }, [userId, season])

  const shouldCheck = !!userId && !seen && !pathname?.startsWith("/wrapped")
  const { data: games } = useSWR(shouldCheck ? wrappedGamesKey(userId!) : null, () => fetchWrappedGames(userId!), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
  const hasWrapped = !!games && seasonsWithGames(games).includes(season)

  const dismiss = () => {
    if (userId) {
      try {
        localStorage.setItem(wrappedSeenKey(userId, season), "1")
      } catch {
        /* privémodus: de server onthoudt het wel */
      }
      markWrappedSeen(season)
    }
    setSeen(true)
  }

  useEffect(() => {
    if (!shouldCheck || !hasWrapped) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  if (!shouldCheck || !hasWrapped) return null

  return (
    <div className="keep-light fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-300" role="dialog" aria-modal="true" aria-labelledby="wrapped-announce-title">
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-800 p-7 text-center text-white shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: "conic-gradient(#fff 25%, transparent 0 50%, #fff 0 75%, transparent 0)", backgroundSize: "40px 40px" }}
        />
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
        <button
          type="button"
          onClick={dismiss}
          className="absolute right-3 top-3 rounded-full p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
          aria-label="Sluiten"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative mx-auto mb-5 grid h-28 w-28 grid-cols-4 overflow-hidden rounded-2xl shadow-xl ring-4 ring-white/20">
          {Array.from({ length: 16 }, (_, i) => (
            <div
              key={i}
              className={`animate-in fade-in zoom-in-50 fill-mode-both ${(Math.floor(i / 4) + i) % 2 ? "bg-white/20" : "bg-white/60"}`}
              style={{ animationDelay: `${(Math.floor(i / 4) + (i % 4)) * 70}ms`, animationDuration: "400ms" }}
            />
          ))}
          <span className="absolute inset-0 flex items-center justify-center font-serif text-6xl leading-none drop-shadow-lg animate-in fade-in slide-in-from-top-6 fill-mode-both" style={{ animationDelay: "600ms", animationDuration: "600ms" }}>
            {"♚︎"}
          </span>
        </div>


        <p className="relative text-xs font-bold uppercase tracking-[0.22em] text-pink-200">KSK Colle Wrapped</p>
        <h2 id="wrapped-announce-title" className="relative mt-2 text-3xl font-black leading-tight">
          Je seizoen {seasonLabel(season)} staat klaar
        </h2>
        <p className="relative mt-3 text-white/80">
          {user?.voornaam ? `${user.voornaam}, b` : "B"}ekijk je partijen, je beste zege, je rivalen en je rating, stap voor stap.
        </p>
        <button
          type="button"
          onClick={() => {
            dismiss()
            router.push("/wrapped")
          }}
          className="relative mt-6 w-full rounded-full bg-white py-3 text-lg font-black text-violet-900 shadow-lg transition hover:scale-[1.02]"
        >
          Bekijken
        </button>
      </div>
    </div>
  )
}
