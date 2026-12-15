"use client"

import { ArrowDown, ArrowUp } from "lucide-react"

/* -------------------------------------------------------------------------- */
/*  Gedeelde bouwstenen voor de compacte (Excel-achtige) tabellen in het      */
/*  adminpaneel: Leden, Lidgeld, Kalender, …                                  */
/* -------------------------------------------------------------------------- */

/** Native keuzelijst in de werkbalk. */
export const SELECT_CLASS =
  "h-8 rounded-md border border-border bg-surface px-2 text-sm text-gray-900 focus:border-mainAccent focus:outline-none focus:ring-1 focus:ring-mainAccent"

/** Omhulsel rond de tabel (scrolt horizontaal op smalle schermen). */
export const TABLE_WRAP_CLASS = "overflow-x-auto rounded-md border border-border/60 bg-surface"

export const TABLE_CLASS = "w-full border-collapse text-sm"

export const THEAD_CLASS = "bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500"

export const TH_CLASS = "px-2 py-1.5 font-semibold"

/** Klikbare rij (klik = bewerken). */
export const ROW_CLASS =
  "cursor-pointer border-b border-border/40 last:border-0 even:bg-gray-50/50 hover:bg-gray-100"

export const TD_CLASS = "px-2 py-1"

export type SortState<K extends string> = { key: K; dir: 1 | -1 }

/** Kolomkop die sorteert bij klik; tweede klik draait de volgorde om. */
export function SortHeader<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  align,
}: {
  label: string
  sortKey: K
  sort: SortState<K>
  onSort: (key: K) => void
  align?: "right"
}) {
  const active = sort.key === sortKey
  const Icon = sort.dir === 1 ? ArrowUp : ArrowDown
  return (
    <th
      className={`${TH_CLASS} ${align === "right" ? "text-right" : ""}`}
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

/** Helper om een sorteerstatus te wisselen. */
export const nextSort = <K extends string>(prev: SortState<K>, key: K): SortState<K> =>
  prev.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: 1 }

/** Icoonknop in de laatste kolom (bewerken / verwijderen). */
export function RowAction({
  label,
  onClick,
  danger,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  danger?: boolean
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={`rounded p-1 text-gray-400 disabled:opacity-40 ${
        danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-gray-100 hover:text-gray-700"
      }`}
    >
      {children}
    </button>
  )
}
