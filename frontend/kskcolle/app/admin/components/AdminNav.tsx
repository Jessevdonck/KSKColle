"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { groupSections, matchesQuery, type AdminSection } from "../sections"

type Props = {
  sections: AdminSection[]
  activeId: string
  onSelect: (id: string) => void
  /** Wordt aangeroepen na elke klik (bv. om het mobiele menu te sluiten). */
  onNavigate?: () => void
  autoFocusSearch?: boolean
}

/** Gegroepeerde navigatie met zoekveld, gedeeld door zijbalk en mobiel menu. */
export default function AdminNav({ sections, activeId, onSelect, onNavigate, autoFocusSearch }: Props) {
  const [query, setQuery] = useState("")

  const filtered = useMemo(() => sections.filter((s) => matchesQuery(s, query)), [sections, query])
  const groups = useMemo(() => groupSections(filtered), [filtered])

  const select = (section: AdminSection) => {
    if (!section.href) onSelect(section.id)
    setQuery("")
    onNavigate?.()
  }

  return (
    <nav aria-label="Adminnavigatie" className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={query}
          autoFocus={autoFocusSearch}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && filtered[0]) {
              e.preventDefault()
              if (filtered[0].href) window.location.href = filtered[0].href
              select(filtered[0])
            }
            if (e.key === "Escape") setQuery("")
          }}
          placeholder="Zoek onderdeel…"
          aria-label="Zoek een beheeronderdeel"
          className="h-9 w-full rounded-md border border-border bg-surface pl-8 pr-8 text-sm text-gray-900 placeholder:text-gray-400 focus:border-mainAccent focus:outline-none focus:ring-1 focus:ring-mainAccent [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-700"
            aria-label="Zoekopdracht wissen"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {groups.length === 0 && <p className="px-2 text-sm text-gray-500">Geen onderdelen gevonden.</p>}

      {groups.map((group) => (
        <div key={group.id}>
          <p className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500">{group.label}</p>
          <ul className="space-y-0.5">
            {group.sections.map((section) => {
              const Icon = section.icon
              const active = section.id === activeId
              const itemClass = cn(
                "group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                active
                  ? "bg-mainAccent/10 font-medium text-gray-900"
                  : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
              )
              const content = (
                <>
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-mainAccent" : "text-gray-400 group-hover:text-gray-600"
                    )}
                  />
                  <span className="flex-1 truncate">{section.label}</span>
                  {section.href && <ArrowUpRight className="h-3.5 w-3.5 text-gray-400" />}
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-mainAccent" aria-hidden />}
                </>
              )
              return (
                <li key={section.id}>
                  {section.href ? (
                    <Link href={section.href} className={itemClass} onClick={() => select(section)}>
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className={itemClass}
                      aria-current={active ? "page" : undefined}
                      onClick={() => select(section)}
                    >
                      {content}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
