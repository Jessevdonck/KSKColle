"use client"

import Link from "next/link"
import useSWR from "swr"
import { format } from "date-fns"
import { nl } from "date-fns/locale"
import { ArrowUpRight, CalendarDays, ChevronRight, Trophy, Users } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { CalendarEvent, Toernooi, User } from "@/data/types"
import { getAll } from "../../api/index"
import { isMember } from "@/lib/membership"
import { groupSections, type AdminSection } from "../sections"

type Props = {
  user: User | null | undefined
  sections: AdminSection[]
  onSelect: (id: string) => void
}

export default function AdminOverview({ user, sections, onSelect }: Props) {
  const can = (id: string) => sections.some((s) => s.id === id)
  // Cijfers alleen ophalen voor wie de bijhorende gegevens mag zien
  const showStats = can("users") || can("lidgeld")

  const { data: users, error: usersError } = useSWR<User[]>(showStats ? "users" : null, () => getAll("users"))
  const { data: activeTournaments, error: toursError } = useSWR<Toernooi[]>(
    showStats ? "tournament?active=true" : null,
    () => getAll("tournament?active=true")
  )
  const { data: events, error: eventsError } = useSWR<CalendarEvent[]>(showStats ? "calendar" : null, () =>
    getAll("calendar")
  )
  /** undefined = laden, null = fout */
  const stat = (list: unknown[] | undefined, error: unknown) => (error ? null : list?.length)

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const upcoming = (events ?? [])
    .filter((ev) => new Date(ev.date) >= today)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  const groups = groupSections(sections.filter((s) => !s.hideOnOverview))

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">
        Welkom terug{user?.voornaam ? `, ${user.voornaam}` : ""}. Kies hieronder een onderdeel of gebruik de navigatie.
      </p>

      {showStats && (
        <>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <StatTile
              icon={Users}
              label="Leden (lidgeld in orde)"
              value={stat(users?.filter(isMember), usersError)}
              onClick={can("users") ? () => onSelect("users") : undefined}
            />
            <StatTile
              icon={Trophy}
              label="Actieve toernooien"
              value={stat(activeTournaments, toursError)}
              onClick={can("tournaments") ? () => onSelect("tournaments") : undefined}
            />
            <StatTile
              icon={CalendarDays}
              label="Komende activiteiten"
              value={eventsError ? null : events ? upcoming.length : undefined}
              onClick={can("calendar") ? () => onSelect("calendar") : undefined}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Panel
              title="Eerstvolgende activiteiten"
              action={can("calendar") ? { label: "Kalender", onClick: () => onSelect("calendar") } : undefined}
            >
              {eventsError ? (
                <Empty>Activiteiten konden niet geladen worden.</Empty>
              ) : !events ? (
                <ListSkeleton />
              ) : upcoming.length === 0 ? (
                <Empty>Geen geplande activiteiten.</Empty>
              ) : (
                <ul className="divide-y divide-border/60">
                  {upcoming.slice(0, 5).map((ev) => (
                    <li key={ev.event_id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="w-11 shrink-0 text-center">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-mainAccent">
                          {format(new Date(ev.date), "MMM", { locale: nl })}
                        </p>
                        <p className="text-lg font-semibold leading-none text-gray-900">
                          {format(new Date(ev.date), "d")}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-900">{ev.title}</p>
                        <p className="truncate text-xs text-gray-500">
                          {[ev.type, ev.startuur, ev.is_youth ? "Jeugd" : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Lopende toernooien"
              action={can("tournaments") ? { label: "Toernooien", onClick: () => onSelect("tournaments") } : undefined}
            >
              {toursError ? (
                <Empty>Toernooien konden niet geladen worden.</Empty>
              ) : !activeTournaments ? (
                <ListSkeleton />
              ) : activeTournaments.length === 0 ? (
                <Empty>Er lopen momenteel geen toernooien.</Empty>
              ) : (
                <ul className="divide-y divide-border/60">
                  {activeTournaments.slice(0, 5).map((t) => (
                    <li key={t.tournament_id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">{t.naam}</p>
                        <p className="truncate text-xs text-gray-500">
                          {[t.class_name, `${t.rondes} rondes`, t.participations ? `${t.participations.length} deelnemers` : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Alle onderdelen</h2>
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.id}>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">{group.label}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {group.sections.map((section) => (
                  <SectionCard key={section.id} section={section} onSelect={onSelect} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function SectionCard({ section, onSelect }: { section: AdminSection; onSelect: (id: string) => void }) {
  const Icon = section.icon
  const className =
    "group flex h-full items-start gap-3 rounded-lg border border-border/60 bg-surface p-3 text-left shadow-sm transition-colors hover:border-mainAccent/50"
  const content = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-mainAccent/10 text-mainAccent">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-sm font-medium text-gray-900">
          {section.label}
          {section.href && <ArrowUpRight className="h-3.5 w-3.5 text-gray-400" />}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-gray-500">{section.description}</span>
      </span>
      {!section.href && (
        <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-mainAccent" />
      )}
    </>
  )
  return section.href ? (
    <Link href={section.href} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={() => onSelect(section.id)} className={className}>
      {content}
    </button>
  )
}

function StatTile({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: LucideIcon
  label: string
  value: number | null | undefined
  onClick?: () => void
}) {
  const body = (
    <>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-mainAccent/10 text-mainAccent sm:h-10 sm:w-10">
        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-semibold leading-tight text-gray-900 tabular-nums">
          {value === undefined ? (
            <span className="inline-block h-6 w-10 animate-pulse rounded bg-gray-200 align-middle" />
          ) : value === null ? (
            "–"
          ) : (
            value
          )}
        </span>
        <span className="block text-[11px] leading-tight text-gray-500 sm:truncate sm:text-xs">{label}</span>
      </span>
    </>
  )
  const className =
    "flex flex-col items-start gap-2 rounded-lg border border-border/60 bg-surface p-3 text-left shadow-sm sm:flex-row sm:items-center sm:gap-3 sm:p-4"
  return onClick ? (
    <button type="button" onClick={onClick} className={`${className} transition-colors hover:border-mainAccent/50`}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  )
}

function Panel({
  title,
  action,
  children,
}: {
  title: string
  action?: { label: string; onClick: () => void }
  children: React.ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-border/60 bg-surface shadow-sm">
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="flex items-center gap-0.5 text-xs font-medium text-gray-500 hover:text-mainAccent"
          >
            {action.label}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-3 p-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-8 animate-pulse rounded bg-gray-100" />
      ))}
    </div>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-sm text-gray-500">{children}</p>
}
