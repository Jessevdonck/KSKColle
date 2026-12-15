"use client"

import type React from "react"
import { format } from "date-fns"
import { nl } from "date-fns/locale"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { eventLocation } from "@/lib/calendarLocation"
import { KeyedMutator } from "swr"
import { Button } from "@/components/ui/button"
import type { CalendarEvent } from "../../../data/types"
import { deleteById } from "@/app/api"
import {
  ROW_CLASS,
  RowAction,
  SELECT_CLASS,
  TABLE_CLASS,
  TABLE_WRAP_CLASS,
  TD_CLASS,
  THEAD_CLASS,
  TH_CLASS,
} from "../components/AdminTable"

interface CalendarEventListProps {
  events: CalendarEvent[]
  mutate: KeyedMutator<CalendarEvent[]>
  showYouth: boolean
  setShowYouth: (showYouth: boolean) => void
  typeFilter: string
  setTypeFilter: (type: string) => void
  uniqueTypes: string[]
  showPastEvents: boolean
  setShowPastEvents: (show: boolean) => void
  monthFilter: string
  setMonthFilter: (month: string) => void
  yearFilter: string
  setYearFilter: (year: string) => void
  uniqueMonths: { value: string; label: string }[]
  uniqueYears: string[]
  isAutoPastEvents: boolean
  onEditEvent: (event: CalendarEvent) => void
  onAddEvent: () => void
}

/** JSON-lijst (of gewone string) uit de database als array. */
const parseList = (value: string | string[] | undefined | null): string[] => {
  if (!value) return []
  if (Array.isArray(value)) return value
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : [String(parsed)]
  } catch {
    return [value]
  }
}

const typeLabel = (type: string) =>
  type.toLowerCase().includes("oost-vlaamse interclub") ? "OVIC" : type

const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

const CalendarEventList: React.FC<CalendarEventListProps> = ({
  events,
  mutate,
  showYouth,
  setShowYouth,
  typeFilter,
  setTypeFilter,
  uniqueTypes,
  showPastEvents,
  setShowPastEvents,
  monthFilter,
  setMonthFilter,
  yearFilter,
  setYearFilter,
  uniqueMonths,
  uniqueYears,
  isAutoPastEvents,
  onEditEvent,
  onAddEvent,
}) => {
  const handleDelete = async (event: CalendarEvent) => {
    if (!window.confirm(`"${event.title}" verwijderen?`)) return
    await mutate(async (current) => {
      const previous = current ?? []
      try {
        await deleteById("calendar", { arg: event.event_id })
        return previous.filter((e) => e.event_id !== event.event_id)
      } catch (e) {
        console.error("Error deleting event:", e)
        return previous
      }
    }, false)
  }

  const today = startOfToday()
  const hasFilters = typeFilter !== "all" || monthFilter !== "all" || yearFilter !== "all"

  return (
    <div>
      {/* Werkbalk */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="inline-flex h-8 items-center rounded-md border border-border bg-surface p-0.5 text-sm">
          {[
            { youth: false, label: "Club" },
            { youth: true, label: "Jeugd" },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setShowYouth(opt.youth)}
              className={`h-full rounded px-2.5 transition-colors ${
                showYouth === opt.youth ? "bg-gray-100 font-medium text-gray-900" : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select aria-label="Type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={SELECT_CLASS}>
          <option value="all">Alle types</option>
          {uniqueTypes.map((type) => (
            <option key={type} value={type}>
              {typeLabel(type)}
            </option>
          ))}
        </select>
        <select aria-label="Maand" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className={SELECT_CLASS}>
          <option value="all">Alle maanden</option>
          {uniqueMonths.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <select aria-label="Jaar" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className={SELECT_CLASS}>
          <option value="all">Alle jaren</option>
          {uniqueYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <label
          className={`flex items-center gap-1.5 text-sm text-gray-700 ${isAutoPastEvents ? "opacity-60" : "cursor-pointer"}`}
          title={isAutoPastEvents ? "Automatisch aan omdat een voorbij jaar gekozen is" : undefined}
        >
          <input
            type="checkbox"
            checked={showPastEvents}
            disabled={isAutoPastEvents}
            onChange={(e) => setShowPastEvents(e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--main-accent)]"
          />
          Ook afgelopen
        </label>

        <span className="text-xs text-gray-500">
          {events.length} {events.length === 1 ? "activiteit" : "activiteiten"}
          {hasFilters && (
            <>
              {" · "}
              <button
                type="button"
                className="underline hover:text-gray-900"
                onClick={() => {
                  setTypeFilter("all")
                  setMonthFilter("all")
                  setYearFilter("all")
                }}
              >
                filters wissen
              </button>
            </>
          )}
        </span>

        <Button variant="accent" size="sm" className="ml-auto h-8" onClick={onAddEvent}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          Nieuwe activiteit
        </Button>
      </div>

      {/* Tabel */}
      <div className={TABLE_WRAP_CLASS}>
        <table className={`${TABLE_CLASS} min-w-[820px]`}>
          <thead className={THEAD_CLASS}>
            <tr className="border-b border-border/60">
              <th className={`${TH_CLASS} w-28`}>Datum</th>
              <th className={`${TH_CLASS} w-14`}>Uur</th>
              <th className={TH_CLASS}>Titel</th>
              <th className={TH_CLASS}>Type</th>
              <th className={TH_CLASS}>Locatie</th>
              {showYouth ? (
                <>
                  <th className={TH_CLASS}>Stappen</th>
                  <th className={TH_CLASS}>Lesgevers</th>
                </>
              ) : (
                <th className={TH_CLASS}>Begeleider</th>
              )}
              <th className={`${TH_CLASS} hidden xl:table-cell`}>Beschrijving</th>
              <th className="w-16 px-1 py-1.5" aria-label="Acties" />
            </tr>
          </thead>
          <tbody>
            {events.map((event) => {
              const date = new Date(event.date)
              const day = new Date(date)
              day.setHours(0, 0, 0, 0)
              const isPast = day < today
              const muted = isPast ? "text-gray-400" : ""
              return (
                <tr key={event.event_id} onClick={() => onEditEvent(event)} className={ROW_CLASS}>
                  <td className={`${TD_CLASS} whitespace-nowrap tabular-nums ${muted || "text-gray-900"}`}>
                    <span className="inline-block w-6 text-xs text-gray-400">
                      {format(date, "EEEEEE", { locale: nl })}
                    </span>
                    {format(date, "dd/MM/yy")}
                  </td>
                  <td className={`${TD_CLASS} whitespace-nowrap text-xs tabular-nums ${muted || "text-gray-600"}`}>
                    {event.startuur || "–"}
                  </td>
                  <td className={`${TD_CLASS} font-medium ${muted || "text-gray-900"}`}>{event.title}</td>
                  <td className={`${TD_CLASS} whitespace-nowrap text-xs ${muted || "text-gray-600"}`}>
                    {typeLabel(event.type)}
                  </td>
                  <td className={`${TD_CLASS} text-xs ${event.locatie ? muted || "text-gray-600" : "text-gray-400"}`}>
                    {eventLocation(event)}
                  </td>
                  {showYouth ? (
                    <>
                      <td className={`${TD_CLASS} text-xs ${muted || "text-gray-600"}`}>
                        {parseList(event.category).join(", ") || "–"}
                      </td>
                      <td className={`${TD_CLASS} text-xs ${muted || "text-gray-600"}`}>
                        {parseList(event.instructors).join(", ") || "–"}
                      </td>
                    </>
                  ) : (
                    <td className={`${TD_CLASS} text-xs ${muted || "text-gray-600"}`}>
                      {parseList(event.begeleider).join(", ") || "–"}
                    </td>
                  )}
                  <td
                    className={`${TD_CLASS} hidden max-w-[260px] truncate text-xs xl:table-cell ${muted || "text-gray-500"}`}
                    title={event.description || undefined}
                  >
                    {event.description || "–"}
                  </td>
                  <td className="whitespace-nowrap px-1 py-1 text-right">
                    <RowAction label={`${event.title} bewerken`} onClick={() => onEditEvent(event)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </RowAction>
                    <RowAction label={`${event.title} verwijderen`} danger onClick={() => handleDelete(event)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </RowAction>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {events.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-gray-500">
            Geen activiteiten {showPastEvents ? "" : "gepland "}voor deze filters.
          </p>
        )}
      </div>
    </div>
  )
}

export default CalendarEventList
