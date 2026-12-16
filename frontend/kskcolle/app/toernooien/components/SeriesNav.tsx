"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { Check, ChevronDown, Flower2, Leaf, Sun, Trophy, Zap, type LucideIcon } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import type { Edition, SeriesInfo, SeriesKey } from "@/lib/tournamentSeries"

export const SERIES_ICONS: Record<SeriesKey, LucideIcon> = {
  herfst: Leaf,
  lente: Flower2,
  blitz: Zap,
  zomer: Sun,
}

/** Link naar een editie: de nieuwste via de reekspagina, oudere via hun toernooi-id */
const editionHref = (series: SeriesInfo, edition: Edition, latest: Edition | undefined) =>
  latest && edition.naam === latest.naam ? `/toernooien/${series.slug}` : `/toernooien/${edition.linkId}`

/**
 * Toernooititel met een pijl ernaast; een klik opent een dropdown om naar een
 * andere editie van dezelfde reeks te gaan.
 */
export function EditionPicker({
  series,
  editions,
  currentNaam,
  children,
}: {
  series: SeriesInfo
  editions: Edition[]
  currentNaam: string
  /** De titel zelf */
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const latest = editions[0]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="group inline-flex items-center gap-1.5 rounded-md text-left transition-colors hover:text-mainAccent"
          aria-label={`${currentNaam}: kies een andere editie`}
        >
          {children}
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-500 transition-colors group-hover:bg-mainAccent/15 group-hover:text-mainAccent",
              open && "bg-mainAccent/15 text-mainAccent",
            )}
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-1">
        <div className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
          Edities {series.name}
        </div>
        <ul className="max-h-80 overflow-y-auto">
          {editions.map((e) => {
            const active = e.naam === currentNaam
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
                  <span className="w-[5.5rem] shrink-0 whitespace-nowrap font-semibold tabular-nums">{e.label}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-gray-500">
                    {!e.finished ? (
                      <span className="font-medium text-emerald-600">Lopend</span>
                    ) : e.winner ? (
                      <span className="inline-flex items-center gap-1">
                        <Trophy className="h-3 w-3 shrink-0 text-yellow-500" />
                        {e.winner}
                      </span>
                    ) : null}
                  </span>
                  {active && <Check className="h-4 w-4 shrink-0 text-mainAccent" />}
                </Link>
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
