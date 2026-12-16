"use client"

import { useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, ChevronDown, Flower2, Leaf, Search, Sun, Zap, type LucideIcon } from "lucide-react"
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
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const latest = editions[0]

  // Zoeken op jaartal of naam ("2019", "2023-2024", "lente 2010")
  const filtered = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (terms.length === 0) return editions
    return editions.filter((e) => terms.every((t) => e.naam.toLowerCase().includes(t)))
  }, [editions, query])

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery("")
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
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
      <PopoverContent align="start" className="w-80 p-1">
        <div className="relative p-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            inputMode="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Enter opent de eerste gevonden editie
              if (e.key === "Enter" && filtered[0]) {
                onOpenChange(false)
                router.push(editionHref(series, filtered[0], latest))
              }
            }}
            placeholder={`Zoek editie (${editions.length})…`}
            className="w-full rounded-md border border-neutral-200 bg-surface py-1.5 pl-8 pr-2 text-sm outline-none focus:border-mainAccent focus:ring-1 focus:ring-mainAccent"
            aria-label={`Zoek een editie van de ${series.name}`}
          />
        </div>
        {/* Vaste maximale hoogte: bij veel edities scrollt de lijst */}
        <ul className="max-h-72 overflow-y-auto overscroll-contain">
          {filtered.length === 0 && (
            <li className="px-2 py-3 text-center text-sm text-gray-500">Geen editie gevonden</li>
          )}
          {filtered.map((e) => {
            const active = e.naam === currentNaam
            return (
              <li key={e.naam}>
                <Link
                  href={editionHref(series, e, latest)}
                  onClick={() => onOpenChange(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                    active ? "bg-mainAccent/10 text-gray-900" : "text-gray-700 hover:bg-gray-50",
                  )}
                >
                  <span className="min-w-0 truncate font-semibold tabular-nums">{e.naam}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-gray-500">
                    {!e.finished && <span className="font-medium text-emerald-600">Lopend</span>}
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
