"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flower2,
  History,
  Leaf,
  Sun,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { periodLabel, type Edition, type SeriesInfo, type SeriesKey } from "@/lib/tournamentSeries"

export const SERIES_ICONS: Record<SeriesKey, LucideIcon> = {
  herfst: Leaf,
  lente: Flower2,
  blitz: Zap,
  zomer: Sun,
}

/** Gekleurd statuslabel van een editie */
function StatusBadge({ edition, className }: { edition: Edition; className?: string }) {
  return edition.finished ? (
    <span className={cn("rounded-full bg-gray-100 px-1.5 py-px text-[10px] font-medium text-gray-500", className)}>
      Afgelopen
    </span>
  ) : (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-px text-[10px] font-semibold text-emerald-700",
        className,
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
      </span>
      Lopend
    </span>
  )
}

const editionHref = (series: SeriesInfo, edition: Edition, latest: Edition | undefined) =>
  latest && edition.naam === latest.naam ? `/toernooien/${series.slug}` : `/toernooien/${edition.linkId}`

/**
 * Balk bovenaan een toernooi uit een reeks: naam van de reeks, wisselen tussen
 * edities en snelkoppelingen naar de erelijst en het reglement.
 */
export function SeriesBar({
  series,
  editions,
  currentNaam,
}: {
  series: SeriesInfo
  editions: Edition[]
  currentNaam: string
}) {
  const [open, setOpen] = useState(false)
  const Icon = SERIES_ICONS[series.key]
  const index = editions.findIndex((e) => e.naam === currentNaam)
  const current = editions[index]
  const latest = editions[0]
  // Lijst is nieuwste eerst: "vorige" editie staat verder in de lijst
  const older = index >= 0 ? editions[index + 1] : undefined
  const newer = index > 0 ? editions[index - 1] : undefined

  const navButton =
    "flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-surface text-gray-600 transition-colors hover:border-mainAccent/50 hover:text-mainAccent"

  return (
    <div className="max-w-[90rem] mx-auto px-3 sm:px-8 lg:px-12 pt-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl border border-mainAccent/20 bg-gradient-to-r from-mainAccent/10 via-mainAccent/5 to-transparent px-3 py-2.5">
        {/* Reeks */}
        <Link href={`/toernooien/${series.slug}`} className="group flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mainAccent text-white shadow-sm">
            <Icon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-tight text-gray-900 group-hover:text-mainAccent">
              {series.name}
            </span>
            <span className="block truncate text-xs text-gray-500">
              {editions.length > 1 ? `${editions.length} edities · ` : ""}
              {series.tagline}
            </span>
          </span>
        </Link>

        {/* Editiekiezer */}
        <div className="flex w-full items-center gap-1.5 sm:ml-auto sm:w-auto">
          {older ? (
            <Link href={editionHref(series, older, latest)} className={navButton} title={`Vorige editie (${older.label})`} aria-label="Vorige editie">
              <ChevronLeft className="h-4 w-4" />
            </Link>
          ) : (
            <span className={cn(navButton, "pointer-events-none opacity-40")} aria-hidden>
              <ChevronLeft className="h-4 w-4" />
            </span>
          )}

          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex h-8 flex-1 items-center gap-2 rounded-lg border border-neutral-200 bg-surface pl-2.5 pr-2 text-sm font-semibold text-gray-900 shadow-sm transition-colors hover:border-mainAccent/50 sm:flex-none"
                aria-label="Kies een editie"
              >
                <span className="text-xs font-normal text-gray-500">Editie</span>
                <span className="tabular-nums">{current?.label ?? "…"}</span>
                {current && <StatusBadge edition={current} />}
                <ChevronDown className={cn("ml-auto h-4 w-4 text-gray-400 transition-transform", open && "rotate-180")} />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-1">
              <div className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                Alle edities
              </div>
              <ul className="max-h-80 overflow-y-auto">
                {editions.map((e) => {
                  const active = e.naam === currentNaam
                  const person = e.winner ?? e.leader
                  return (
                    <li key={e.naam}>
                      <Link
                        href={editionHref(series, e, latest)}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                          active ? "bg-mainAccent/10 text-gray-900" : "text-gray-700 hover:bg-gray-50",
                        )}
                      >
                        <span className="w-[4.5rem] shrink-0 font-semibold tabular-nums">{e.label}</span>
                        <span className="min-w-0 flex-1 truncate text-xs text-gray-500">
                          {!e.finished ? (
                            <StatusBadge edition={e} />
                          ) : person ? (
                            <span className="inline-flex items-center gap-1">
                              <Trophy className="h-3 w-3 shrink-0 text-yellow-500" />
                              {person}
                            </span>
                          ) : (
                            `${e.players} spelers`
                          )}
                        </span>
                        {active && <Check className="h-4 w-4 shrink-0 text-mainAccent" />}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </PopoverContent>
          </Popover>

          {newer ? (
            <Link href={editionHref(series, newer, latest)} className={navButton} title={`Volgende editie (${newer.label})`} aria-label="Volgende editie">
              <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <span className={cn(navButton, "pointer-events-none opacity-40")} aria-hidden>
              <ChevronRight className="h-4 w-4" />
            </span>
          )}
        </div>

        {/* Snelkoppelingen */}
        <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto">
          <Link
            href={`/erelijsten/${series.erelijst}`}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-mainAccent px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-mainAccentDark"
          >
            <Trophy className="h-4 w-4" />
            Erelijst
          </Link>
          <Link
            href={`/toernooien/reglement?tab=${series.reglement}`}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-3 text-sm font-medium text-gray-700 transition-colors hover:border-mainAccent/50 hover:text-mainAccent"
          >
            <BookOpen className="h-4 w-4" />
            Reglement
          </Link>
        </div>
      </div>
    </div>
  )
}

const INITIAL_VISIBLE = 8

/** Overzicht van alle edities onderaan een toernooi uit een reeks. */
export function SeriesEditions({
  series,
  editions,
  currentNaam,
}: {
  series: SeriesInfo
  editions: Edition[]
  currentNaam: string
}) {
  const [showAll, setShowAll] = useState(false)
  const latest = editions[0]
  const others = useMemo(() => editions.filter((e) => e.naam !== currentNaam), [editions, currentNaam])
  const visible = showAll ? others : others.slice(0, INITIAL_VISIBLE)

  if (others.length === 0) return null

  return (
    <section className="max-w-[90rem] mx-auto px-3 sm:px-8 lg:px-12 pb-8" aria-labelledby="edities-titel">
      <div className="mx-auto max-w-7xl sm:px-2">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2 border-t border-neutral-200 pt-5">
          <div>
            <h2 id="edities-titel" className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <History className="h-4 w-4 text-mainAccent" />
              {latest && latest.naam !== currentNaam ? "Andere edities" : "Vorige edities"}
            </h2>
            <p className="text-xs text-gray-500">
              {series.name} · {editions.length} edities sinds {editions[editions.length - 1]?.label.slice(0, 4)}
            </p>
          </div>
          <Link
            href={`/erelijsten/${series.erelijst}`}
            className="group inline-flex items-center gap-1 text-sm font-medium text-mainAccent hover:underline"
          >
            {series.erelijstLabel}
            <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((e) => {
            const period = periodLabel(e.start, e.end)
            const person = e.winner ?? e.leader
            return (
              <li key={e.naam}>
                <Link
                  href={editionHref(series, e, latest)}
                  className="group flex h-full flex-col gap-1 rounded-lg border border-neutral-200 bg-surface p-2.5 transition-all hover:-translate-y-0.5 hover:border-mainAccent/50 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-lg font-bold leading-none tabular-nums text-gray-900 group-hover:text-mainAccent">
                      {e.label}
                    </span>
                    {!e.finished && <StatusBadge edition={e} />}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-gray-500">
                    {period && <span>{period}</span>}
                    <span className="inline-flex items-center gap-0.5">
                      <Users className="h-3 w-3" />
                      {e.players}
                    </span>
                    {e.classes.length > 1 && <span>{e.classes.length} klassen</span>}
                  </div>
                  <div className="mt-auto flex min-w-0 items-center gap-1 pt-1 text-xs">
                    {person ? (
                      <>
                        <Trophy className={cn("h-3.5 w-3.5 shrink-0", e.winner ? "text-yellow-500" : "text-gray-400")} />
                        <span className="truncate font-medium text-gray-800" title={e.winner ? "Winnaar" : "Leider"}>
                          {person}
                        </span>
                      </>
                    ) : (
                      <span className="text-gray-400">Bekijk uitslagen</span>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>

        {others.length > INITIAL_VISIBLE && (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-surface px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:border-mainAccent/50 hover:text-mainAccent"
            >
              {showAll ? "Toon minder" : `Toon alle ${others.length} edities`}
              <ChevronDown className={cn("h-4 w-4 transition-transform", showAll && "rotate-180")} />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
