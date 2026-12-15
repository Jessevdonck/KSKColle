"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import useSWRMutation from "swr/mutation"
import { ArrowDown, ArrowUp, Copy, Pencil, Search, Trash2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { User } from "@/data/types"
import PlayerLink from "@/app/components/PlayerLink"
import { isMember } from "@/lib/membership"
import { getAll, deleteById } from "../../api/index"
import AddOrEditUser from "./components/AddOrEditUser"
import EditForm from "./components/forms/EditForm"

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const rolesOf = (u: User): string[] => {
  const r = u.roles as unknown
  if (Array.isArray(r)) return r
  if (typeof r === "string") {
    try {
      const parsed = JSON.parse(r)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  bestuurslid: "Bestuur",
  author: "Auteur",
  puzzlemaster: "Puzzels",
  exlid: "Ex-lid",
}

type FilterKey = "all" | "members" | "youth" | "admin" | "bestuurslid" | "author" | "exlid"

const FILTERS: { key: FilterKey; label: string; test: (u: User) => boolean }[] = [
  { key: "all", label: "Iedereen", test: () => true },
  { key: "members", label: "Leden (lidgeld in orde)", test: isMember },
  { key: "youth", label: "Jeugd", test: (u) => u.is_youth === true },
  { key: "admin", label: "Admin", test: (u) => rolesOf(u).includes("admin") },
  { key: "bestuurslid", label: "Bestuur", test: (u) => rolesOf(u).includes("bestuurslid") },
  { key: "author", label: "Auteur", test: (u) => rolesOf(u).includes("author") },
  { key: "exlid", label: "Ex-lid", test: (u) => rolesOf(u).includes("exlid") },
]

type SortKey = "naam" | "geboortedatum" | "elo" | "fide" | "status"

const SELECT_CLASS =
  "h-8 rounded-md border border-border bg-surface px-2 text-sm text-gray-900 focus:border-mainAccent focus:outline-none focus:ring-1 focus:ring-mainAccent"

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function UsersManagement() {
  const { toast } = useToast()
  const { data: users = [], error, isLoading, mutate } = useSWR<User[]>("users", () => getAll("users"))
  const { trigger: deleteUser, isMutating: isDeleting } = useSWRMutation("users", deleteById)

  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<FilterKey>("all")
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "naam", dir: 1 })
  const [editingUser, setEditingUser] = useState<User | null>(null)

  const memberCount = useMemo(() => users.filter(isMember).length, [users])
  const filterCounts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, users.filter(f.test).length])) as Record<FilterKey, number>,
    [users]
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const test = FILTERS.find((f) => f.key === filter)!.test
    const value = (u: User): string | number => {
      switch (sort.key) {
        case "naam":
          return `${u.achternaam} ${u.voornaam}`.toLowerCase()
        case "geboortedatum":
          return u.geboortedatum ? new Date(u.geboortedatum).getTime() : 0
        case "elo":
          return u.schaakrating_elo ?? 0
        case "fide":
          return u.fide_id ?? 0
        case "status":
          return isMember(u) ? 0 : 1
      }
    }
    return users
      .filter(test)
      .filter(
        (u) =>
          !q ||
          `${u.voornaam} ${u.achternaam}`.toLowerCase().includes(q) ||
          `${u.achternaam} ${u.voornaam}`.toLowerCase().includes(q) ||
          (u.email?.toLowerCase().includes(q) ?? false) ||
          (u.fide_id?.toString().includes(q) ?? false)
      )
      .sort((x, y) => {
        const a = value(x)
        const b = value(y)
        return (a < b ? -1 : a > b ? 1 : 0) * sort.dir
      })
  }, [users, search, filter, sort])

  const toggleSort = (key: SortKey) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: 1 }))

  const handleDelete = async (user: User) => {
    if (!window.confirm(`${user.voornaam} ${user.achternaam} definitief verwijderen?`)) return
    try {
      await deleteUser(user.user_id)
      await mutate((current) => current?.filter((u) => u.user_id !== user.user_id), { revalidate: true })
      toast({ title: "Verwijderd", description: `${user.voornaam} ${user.achternaam} is verwijderd.` })
    } catch (err) {
      console.error("Error deleting user:", err)
      toast({ title: "Fout", description: "Kon speler niet verwijderen.", variant: "destructive" })
    }
  }

  const handleCopyEmails = async () => {
    const emails = users
      .filter((u) => u.email && u.lidgeld_betaald === true)
      .map((u) => u.email as string)
    if (emails.length === 0) {
      toast({ title: "Geen e-mailadressen", description: "Geen actieve leden met e-mailadres gevonden.", variant: "destructive" })
      return
    }
    try {
      await navigator.clipboard.writeText(emails.join(", "))
      toast({ title: "Gekopieerd", description: `${emails.length} e-mailadressen naar het klembord gekopieerd.` })
    } catch {
      toast({ title: "Fout", description: "Kon e-mailadressen niet kopiëren.", variant: "destructive" })
    }
  }

  if (error) {
    return <p className="py-10 text-center text-sm text-red-600">De leden konden niet geladen worden.</p>
  }

  return (
    <div>
      {/* Werkbalk */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Zoek naam, e-mail of FIDE ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 text-sm"
          />
        </div>
        <select
          aria-label="Filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value as FilterKey)}
          className={SELECT_CLASS}
        >
          {FILTERS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label} ({filterCounts[f.key] ?? 0})
            </option>
          ))}
        </select>
        <span className="text-xs text-gray-500">
          <span className="font-semibold text-gray-900">{memberCount}</span> leden
          {(search || filter !== "all") && <> · {rows.length} getoond</>}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8" onClick={handleCopyEmails} title="E-mailadressen van actieve leden kopiëren">
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            E-mails
          </Button>
          <AddOrEditUser onRefresh={() => mutate()} />
        </div>
      </div>

      {/* Tabel */}
      <div className="overflow-x-auto rounded-md border border-border/60 bg-surface">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            <tr className="border-b border-border/60">
              <SortHeader label="Naam" sortKey="naam" sort={sort} onSort={toggleSort} />
              <th className="hidden px-2 py-1.5 font-semibold lg:table-cell">E-mail</th>
              <SortHeader label="Geboren" sortKey="geboortedatum" sort={sort} onSort={toggleSort} />
              <SortHeader label="Elio" sortKey="elo" sort={sort} onSort={toggleSort} align="right" />
              <SortHeader label="FIDE ID" sortKey="fide" sort={sort} onSort={toggleSort} align="right" />
              <th className="px-2 py-1.5 font-semibold">Rollen</th>
              <SortHeader label="Lidgeld" sortKey="status" sort={sort} onSort={toggleSort} />
              <th className="w-16 px-1 py-1.5" aria-label="Acties" />
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const member = isMember(u)
              const tags = [
                ...(u.is_youth ? ["Jeugd"] : []),
                ...rolesOf(u)
                  .map((r) => ROLE_LABELS[r])
                  .filter(Boolean),
              ]
              return (
                <tr
                  key={u.user_id}
                  onClick={() => setEditingUser(u)}
                  className="cursor-pointer border-b border-border/40 last:border-0 even:bg-gray-50/50 hover:bg-mainAccent/5"
                >
                  <td className="whitespace-nowrap px-2 py-1 font-medium text-gray-900">
                    <PlayerLink voornaam={u.voornaam} achternaam={u.achternaam}>
                      {u.achternaam} {u.voornaam}
                    </PlayerLink>
                  </td>
                  <td className="hidden max-w-[220px] truncate px-2 py-1 text-xs text-gray-500 lg:table-cell">
                    {u.email || "–"}
                  </td>
                  <td className="whitespace-nowrap px-2 py-1 text-xs tabular-nums text-gray-600">
                    {u.geboortedatum ? new Date(u.geboortedatum).toLocaleDateString("nl-BE") : "–"}
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums text-gray-900">{u.schaakrating_elo || "–"}</td>
                  <td className="px-2 py-1 text-right text-xs tabular-nums text-gray-600">{u.fide_id || "–"}</td>
                  <td className="px-2 py-1 text-xs text-gray-500">{tags.length ? tags.join(" · ") : "–"}</td>
                  <td className="px-2 py-1">
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <span className={`h-1.5 w-1.5 rounded-full ${member ? "bg-green-500" : "bg-gray-300"}`} aria-hidden />
                      <span className={member ? "text-gray-900" : "text-gray-500"}>{member ? "Lid" : "Geen lid"}</span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-1 py-1 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setEditingUser(u)
                      }}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                      aria-label={`${u.voornaam} ${u.achternaam} bewerken`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(u)
                      }}
                      className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                      aria-label={`${u.voornaam} ${u.achternaam} verwijderen`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {isLoading && <p className="px-3 py-6 text-center text-sm text-gray-500">Laden…</p>}
        {!isLoading && rows.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-gray-500">Geen spelers gevonden voor deze filters.</p>
        )}
      </div>

      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base">
              {editingUser ? `${editingUser.voornaam} ${editingUser.achternaam} bewerken` : "Speler bewerken"}
            </DialogTitle>
          </DialogHeader>
          {editingUser && (
            <EditForm user={editingUser} onClose={() => setEditingUser(null)} onRefresh={() => mutate()} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  align,
}: {
  label: string
  sortKey: SortKey
  sort: { key: SortKey; dir: 1 | -1 }
  onSort: (key: SortKey) => void
  align?: "right"
}) {
  const active = sort.key === sortKey
  const Icon = sort.dir === 1 ? ArrowUp : ArrowDown
  return (
    <th
      className={`px-2 py-1.5 font-semibold ${align === "right" ? "text-right" : ""}`}
      aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-0.5 uppercase tracking-wide hover:text-gray-900 ${active ? "text-gray-900" : ""}`}
      >
        {label}
        {active && <Icon className="h-3 w-3" />}
      </button>
    </th>
  )
}
