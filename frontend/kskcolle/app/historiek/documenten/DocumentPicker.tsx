"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, ChevronDown, FileText, Search } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export interface PickerItem {
  slug: string
  title: string
  subtitle?: string
  /** Extra zoekwoorden (jaartal, jaargang, ...) */
  keywords?: string
  group: string
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

/** Titel van de pagina die tegelijk een doorzoekbare keuzelijst is */
export default function DocumentPicker({
  items,
  value,
  onChange,
}: {
  items: PickerItem[]
  value: string
  onChange: (slug: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const selected = items.find((i) => i.slug === value)

  const filtered = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean)
    if (!words.length) return items
    return items.filter((item) => {
      const hay = normalize(`${item.title} ${item.subtitle ?? ""} ${item.keywords ?? ""} ${item.group}`)
      return words.every((w) => hay.includes(w))
    })
  }, [items, query])

  useEffect(() => {
    if (!open) return
    setQuery("")
  }, [open])

  useEffect(() => {
    // Bij openen het gekozen document markeren, bij zoeken het eerste resultaat
    const index = query ? 0 : Math.max(0, filtered.findIndex((i) => i.slug === value))
    setActive(index)
  }, [query, open, filtered, value])

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" })
  }, [active, open])

  const choose = (slug: string) => {
    onChange(slug)
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => Math.min(filtered.length - 1, a + 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === "Enter") {
      e.preventDefault()
      const item = filtered[active]
      if (item) choose(item.slug)
    }
  }

  let lastGroup = ""

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="group flex min-w-0 max-w-full items-center gap-2 rounded-md px-1 py-0.5 text-left transition hover:bg-mainAccent/10"
          aria-label="Kies een document"
        >
          <FileText className="h-5 w-5 shrink-0 text-mainAccent" />
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold text-mainAccent md:text-lg">
              {selected?.title ?? "Kies een document"}
            </span>
            {selected?.subtitle && (
              <span className="block truncate text-xs text-muted-foreground">{selected.subtitle}</span>
            )}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-mainAccent transition group-data-[state=open]:rotate-180" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(26rem,calc(100vw-1.5rem))] p-0" onKeyDown={onKeyDown}>
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Zoek op titel, jaar of jaargang…"
            className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            aria-label="Zoek een document"
          />
        </div>
        <div ref={listRef} className="max-h-[min(24rem,60vh)] overflow-y-auto py-1" role="listbox">
          {filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">Geen documenten gevonden</p>
          )}
          {filtered.map((item, index) => {
            const header = item.group !== lastGroup ? item.group : null
            lastGroup = item.group
            return (
              <div key={item.slug}>
                {header && (
                  <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {header}
                  </div>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={item.slug === value}
                  data-index={index}
                  onMouseMove={() => setActive(index)}
                  onClick={() => choose(item.slug)}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm",
                    index === active && "bg-mainAccent/10",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{item.title}</span>
                    {item.subtitle && (
                      <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span>
                    )}
                  </span>
                  {item.slug === value && <Check className="h-4 w-4 shrink-0 text-mainAccent" />}
                </button>
              </div>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
