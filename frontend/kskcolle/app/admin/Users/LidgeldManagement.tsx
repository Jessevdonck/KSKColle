"use client"

import { useState } from 'react'
import useSWR from 'swr'
import { getLidgeldStatus, updateLidgeldStatus } from '../../api'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Users, Euro, Search, Check, Pencil, ArrowUp, ArrowDown } from 'lucide-react'
import { format } from 'date-fns'
import PlayerLink from "@/app/components/PlayerLink"

export interface LidgeldUser {
  user_id: number
  voornaam: string
  achternaam: string
  email: string
  tel_nummer: string
  is_youth: boolean
  lidgeld_betaald: boolean
  lidgeld_periode_start?: string | null
  lidgeld_periode_eind?: string | null
  bondslidgeld_betaald: boolean
  bondslidgeld_periode_start?: string | null
  bondslidgeld_periode_eind?: string | null
  jeugdlidgeld_betaald: boolean
  jeugdlidgeld_periode_start?: string | null
  jeugdlidgeld_periode_eind?: string | null
  roles: string[]
}

type LidgeldManagementProps = {
  /** Geen volledige pagina-layout (gebruik binnen ledenbeheer) */
  embedded?: boolean
  /** Na opslaan (bv. ledenlijst-cache verversen) */
  onLidgeldUpdated?: () => void
}

export default function LidgeldManagement({ embedded = false, onLidgeldUpdated }: LidgeldManagementProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'unpaid' | 'expired'>('all')
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'bestuurslid' | 'user' | 'youth' | 'exlid'>('all')
  const [editingUser, setEditingUser] = useState<LidgeldUser | null>(null)

  const { data: users = [], error, isLoading, mutate } = useSWR('lidgeld-status', getLidgeldStatus)
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'naam', dir: 1 })

  const filteredUsers = users.filter((user: LidgeldUser) => {
    const matchesSearch = 
      user.voornaam.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.achternaam.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false)

    if (!matchesSearch) return false

    let userRoles: string[] = []
    if (typeof user.roles === 'string') {
      try {
        userRoles = JSON.parse(user.roles)
      } catch {
        userRoles = []
      }
    } else if (Array.isArray(user.roles)) {
      userRoles = user.roles
    }
    
    let matchesRole = true
    
    if (roleFilter !== 'all') {
      switch (roleFilter) {
        case 'admin':
          matchesRole = userRoles.includes('admin')
          break
        case 'bestuurslid':
          matchesRole = userRoles.includes('bestuurslid')
          break
        case 'youth':
          matchesRole = user.is_youth === true
          break
        case 'exlid':
          matchesRole = userRoles.includes('exlid')
          break
        case 'user':
          matchesRole = userRoles.includes('user') && !userRoles.includes('admin') && !userRoles.includes('bestuurslid') && !userRoles.includes('exlid') && !user.is_youth
          break
        default:
          matchesRole = true
      }
    }

    if (!matchesRole) return false

    // Jeugdleden betalen jeugdlidgeld; sommigen betalen (ook) volwassen lidgeld.
    // Voor hen telt dus elk van beide, voor volwassenen enkel het gewone lidgeld.
    const paid = user.is_youth
      ? user.jeugdlidgeld_betaald === true || user.lidgeld_betaald === true
      : user.lidgeld_betaald === true
    const endDates = user.is_youth
      ? [user.jeugdlidgeld_periode_eind, user.lidgeld_periode_eind]
      : [user.lidgeld_periode_eind]
    const lastEnd = endDates
      .filter((d): d is string => Boolean(d))
      .map((d) => new Date(d))
      .sort((a, b) => b.getTime() - a.getTime())[0]

    switch (filterStatus) {
      case 'paid':
        return paid
      case 'unpaid':
        return !paid
      case 'expired':
        return !paid && Boolean(lastEnd) && lastEnd <= new Date()
      default:
        return true
    }
  })

  const isMembershipPeriodValid = (endDate: string | null | undefined): boolean => {
    if (!endDate) return false
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const end = new Date(endDate)
    end.setHours(0, 0, 0, 0)
    return end >= today
  }

  const getMembershipStatus = (user: LidgeldUser) => {
    const lidgeldValid = user.lidgeld_betaald === true && isMembershipPeriodValid(user.lidgeld_periode_eind)
    const bondslidgeldValid = user.bondslidgeld_betaald === true && isMembershipPeriodValid(user.bondslidgeld_periode_eind)
    const jeugdlidgeldValid = user.jeugdlidgeld_betaald === true && isMembershipPeriodValid(user.jeugdlidgeld_periode_eind)
    const isMember = user.is_youth ? jeugdlidgeldValid : lidgeldValid

    const expiresAt = [user.lidgeld_periode_eind, user.bondslidgeld_periode_eind, user.jeugdlidgeld_periode_eind]
      .filter(Boolean)
      .sort((a, b) => new Date(b!).getTime() - new Date(a!).getTime())[0]

    return {
      isMember,
      lidgeldValid,
      bondslidgeldValid,
      jeugdlidgeldValid,
      expiresAt: expiresAt ? new Date(expiresAt) : null
    }
  }

  const handleUpdateLidgeld = async (userId: number, data: Record<string, unknown>) => {
    try {
      await updateLidgeldStatus(userId, data)
      mutate()
      onLidgeldUpdated?.()
      setEditingUser(null)
    } catch (err) {
      console.error('Failed to update lidgeld status:', err)
    }
  }

  if (error) {
    return (
      <div className={embedded ? "py-6" : "min-h-screen flex items-center justify-center"}>
        <div className="bg-surface rounded-lg p-6 text-center border border-border/50 shadow-sm">
          <div className="bg-red-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-2">
            <Users className="h-6 w-6 text-red-500" />
          </div>
          <h2 className="text-lg font-semibold text-gray-800 mb-1.5">Fout bij laden</h2>
          <p className="text-gray-600 text-sm">De lidgeld gegevens konden niet worden geladen.</p>
        </div>
      </div>
    )
  }

  const sortedUsers = [...filteredUsers].sort((x: LidgeldUser, y: LidgeldUser) => {
    const value = (u: LidgeldUser): string | number => {
      const st = getMembershipStatus(u)
      switch (sort.key) {
        case 'naam':
          return `${u.achternaam} ${u.voornaam}`.toLowerCase()
        case 'status':
          return st.isMember ? 0 : 1
        case 'lidgeld':
          return u.lidgeld_periode_eind ? new Date(u.lidgeld_periode_eind).getTime() : 0
        case 'bond':
          return u.bondslidgeld_periode_eind ? new Date(u.bondslidgeld_periode_eind).getTime() : 0
        case 'jeugd':
          return u.jeugdlidgeld_periode_eind ? new Date(u.jeugdlidgeld_periode_eind).getTime() : 0
      }
    }
    const a = value(x)
    const b = value(y)
    return (a < b ? -1 : a > b ? 1 : 0) * sort.dir
  })

  const memberCount = filteredUsers.filter((u: LidgeldUser) => getMembershipStatus(u).isMember).length

  const toggleSort = (key: SortKey) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: 1 }))

  return (
    <div className={embedded ? "" : "mx-auto max-w-7xl px-3 py-4 sm:px-4 lg:px-6"}>
      {!embedded && (
        <div className="mb-3 flex items-center gap-2">
          <Euro className="h-5 w-5 text-mainAccent" />
          <h1 className="text-xl font-semibold text-gray-900">Lidgeld</h1>
        </div>
      )}

      {/* Werkbalk */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <Input
            id="search"
            placeholder="Zoek naam of e-mail…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-8 pl-8 text-sm"
          />
        </div>
        <select
          aria-label="Lidgeldstatus"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'all' | 'paid' | 'unpaid' | 'expired')}
          className={SELECT_CLASS}
        >
          <option value="all">Alle statussen</option>
          <option value="paid">Lidgeld betaald</option>
          <option value="unpaid">Geen lidgeld</option>
          <option value="expired">Verlopen</option>
        </select>
        <select
          aria-label="Rol"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
          className={SELECT_CLASS}
        >
          <option value="all">Alle rollen</option>
          <option value="admin">Admin</option>
          <option value="bestuurslid">Bestuurslid</option>
          <option value="user">Leden</option>
          <option value="youth">Jeugd</option>
          <option value="exlid">Ex-lid</option>
        </select>
        <span className="ml-auto text-xs text-gray-500">
          {filteredUsers.length} {filteredUsers.length === 1 ? 'rij' : 'rijen'} · {memberCount} met geldig lidmaatschap
        </span>
      </div>

      {/* Tabel */}
      <div className="overflow-x-auto rounded-md border border-border/60 bg-surface">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            <tr className="border-b border-border/60">
              <SortHeader label="Naam" sortKey="naam" sort={sort} onSort={toggleSort} />
              <th className="hidden px-2 py-1.5 font-semibold lg:table-cell">E-mail</th>
              <th className="px-2 py-1.5 font-semibold">Type</th>
              <SortHeader label="Status" sortKey="status" sort={sort} onSort={toggleSort} />
              <SortHeader label="Lidgeld" sortKey="lidgeld" sort={sort} onSort={toggleSort} />
              <SortHeader label="Bondslidgeld" sortKey="bond" sort={sort} onSort={toggleSort} />
              <SortHeader label="Jeugdlidgeld" sortKey="jeugd" sort={sort} onSort={toggleSort} />
              <th className="w-9 px-1 py-1.5" aria-label="Acties" />
            </tr>
          </thead>
          <tbody>
            {sortedUsers.map((user: LidgeldUser) => {
              const status = getMembershipStatus(user)
              return (
                <tr
                  key={user.user_id}
                  onClick={() => setEditingUser(user)}
                  className="cursor-pointer border-b border-border/40 last:border-0 even:bg-gray-50/50 hover:bg-mainAccent/5"
                >
                  <td className="whitespace-nowrap px-2 py-1 font-medium text-gray-900">
                    <PlayerLink voornaam={user.voornaam} achternaam={user.achternaam}>
                      {user.achternaam} {user.voornaam}
                    </PlayerLink>
                  </td>
                  <td className="hidden max-w-[220px] truncate px-2 py-1 text-xs text-gray-500 lg:table-cell">
                    {user.email || '–'}
                  </td>
                  <td className="px-2 py-1 text-xs text-gray-500">{user.is_youth ? 'Jeugd' : 'Volw.'}</td>
                  <td className="px-2 py-1">
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${status.isMember ? 'bg-green-500' : 'bg-gray-300'}`}
                        aria-hidden
                      />
                      <span className={status.isMember ? 'text-gray-900' : 'text-gray-500'}>
                        {status.isMember ? 'Lid' : 'Geen lid'}
                      </span>
                    </span>
                  </td>
                  <FeeCell paid={user.lidgeld_betaald} valid={status.lidgeldValid} end={user.lidgeld_periode_eind} />
                  <FeeCell
                    paid={user.bondslidgeld_betaald}
                    valid={status.bondslidgeldValid}
                    end={user.bondslidgeld_periode_eind}
                  />
                  {user.is_youth ? (
                    <FeeCell
                      paid={user.jeugdlidgeld_betaald}
                      valid={status.jeugdlidgeldValid}
                      end={user.jeugdlidgeld_periode_eind}
                    />
                  ) : (
                    <td className="px-2 py-1 text-xs text-gray-300">n.v.t.</td>
                  )}
                  <td className="px-1 py-1 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setEditingUser(user)
                      }}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                      aria-label={`Lidgeld van ${user.voornaam} ${user.achternaam} bewerken`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {isLoading && <p className="px-3 py-6 text-center text-sm text-gray-500">Laden…</p>}
        {!isLoading && sortedUsers.length === 0 && (
          <div className="px-3 py-6 text-center">
            <Users className="mx-auto mb-1 h-6 w-6 text-gray-300" />
            <p className="text-sm text-gray-500">Geen leden gevonden voor deze filters.</p>
          </div>
        )}
      </div>

      {editingUser && (
        <LidgeldEditModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSave={handleUpdateLidgeld}
        />
      )}
    </div>
  )
}

type SortKey = 'naam' | 'status' | 'lidgeld' | 'bond' | 'jeugd'

const SELECT_CLASS =
  "h-8 rounded-md border border-border bg-surface px-2 text-sm text-gray-900 focus:border-mainAccent focus:outline-none focus:ring-1 focus:ring-mainAccent"

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string
  sortKey: SortKey
  sort: { key: SortKey; dir: 1 | -1 }
  onSort: (key: SortKey) => void
}) {
  const active = sort.key === sortKey
  const Icon = sort.dir === 1 ? ArrowUp : ArrowDown
  return (
    <th className="px-2 py-1.5 font-semibold" aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-0.5 uppercase tracking-wide hover:text-gray-900 ${active ? 'text-gray-900' : ''}`}
      >
        {label}
        {active && <Icon className="h-3 w-3" />}
      </button>
    </th>
  )
}

/** Eén lidgeldcel: vinkje + einddatum, of een streepje. Verlopen = grijs doorstreept. */
function FeeCell({ paid, valid, end }: { paid: boolean; valid: boolean; end?: string | null }) {
  const endLabel = end ? format(new Date(end), 'dd/MM/yy') : null
  if (valid) {
    return (
      <td className="whitespace-nowrap px-2 py-1 text-xs">
        <span className="inline-flex items-center gap-1 text-gray-900">
          <Check className="h-3.5 w-3.5 text-green-600" />
          {endLabel && <span className="tabular-nums text-gray-500">t/m {endLabel}</span>}
        </span>
      </td>
    )
  }
  if (paid && endLabel) {
    return (
      <td className="whitespace-nowrap px-2 py-1 text-xs text-gray-400" title="Verlopen">
        <span className="tabular-nums line-through">t/m {endLabel}</span>
      </td>
    )
  }
  return <td className="px-2 py-1 text-xs text-gray-300">–</td>
}

function LidgeldEditModal({ user, onClose, onSave }: {
  user: LidgeldUser
  onClose: () => void
  onSave: (userId: number, data: Record<string, unknown>) => void
}) {
  const [formData, setFormData] = useState({
    lidgeld_betaald: user.lidgeld_betaald,
    lidgeld_periode_start: user.lidgeld_periode_start ? format(new Date(user.lidgeld_periode_start), 'yyyy-MM-dd') : '',
    lidgeld_periode_eind: user.lidgeld_periode_eind ? format(new Date(user.lidgeld_periode_eind), 'yyyy-MM-dd') : '',
    bondslidgeld_betaald: user.bondslidgeld_betaald,
    bondslidgeld_periode_start: user.bondslidgeld_periode_start ? format(new Date(user.bondslidgeld_periode_start), 'yyyy-MM-dd') : '',
    bondslidgeld_periode_eind: user.bondslidgeld_periode_eind ? format(new Date(user.bondslidgeld_periode_eind), 'yyyy-MM-dd') : '',
    jeugdlidgeld_betaald: user.jeugdlidgeld_betaald,
    jeugdlidgeld_periode_start: user.jeugdlidgeld_periode_start ? format(new Date(user.jeugdlidgeld_periode_start), 'yyyy-MM-dd') : '',
    jeugdlidgeld_periode_eind: user.jeugdlidgeld_periode_eind ? format(new Date(user.jeugdlidgeld_periode_eind), 'yyyy-MM-dd') : '',
  })

  const getAugust31st = () => {
    const today = new Date()
    const currentYear = today.getFullYear()
    const currentMonth = today.getMonth()
    const currentDay = today.getDate()
    
    const yearForAugust31 = (currentMonth > 7 || (currentMonth === 7 && currentDay > 31)) 
      ? currentYear + 1 
      : currentYear
    
    return new Date(yearForAugust31, 7, 31)
  }

  const handleLidgeldChange = (checked: boolean) => {
    const today = new Date()
    const august31 = getAugust31st()
    
    setFormData(prev => ({
      ...prev,
      lidgeld_betaald: checked,
      lidgeld_periode_start: checked && !prev.lidgeld_periode_start ? format(today, 'yyyy-MM-dd') : prev.lidgeld_periode_start,
      lidgeld_periode_eind: checked && !prev.lidgeld_periode_eind ? format(august31, 'yyyy-MM-dd') : prev.lidgeld_periode_eind,
    }))
  }

  const handleBondslidgeldChange = (checked: boolean) => {
    const today = new Date()
    const august31 = getAugust31st()

    setFormData(prev => ({
      ...prev,
      bondslidgeld_betaald: checked,
      bondslidgeld_periode_start: checked && !prev.bondslidgeld_periode_start ? format(today, 'yyyy-MM-dd') : prev.bondslidgeld_periode_start,
      bondslidgeld_periode_eind: checked && !prev.bondslidgeld_periode_eind ? format(august31, 'yyyy-MM-dd') : prev.bondslidgeld_periode_eind,
    }))
  }

  const handleJeugdlidgeldChange = (checked: boolean) => {
    const today = new Date()
    const august31 = getAugust31st()

    setFormData(prev => ({
      ...prev,
      jeugdlidgeld_betaald: checked,
      jeugdlidgeld_periode_start: checked && !prev.jeugdlidgeld_periode_start ? format(today, 'yyyy-MM-dd') : prev.jeugdlidgeld_periode_start,
      jeugdlidgeld_periode_eind: checked && !prev.jeugdlidgeld_periode_eind ? format(august31, 'yyyy-MM-dd') : prev.jeugdlidgeld_periode_eind,
    }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    const today = new Date()
    const august31 = getAugust31st()
    
    const data = {
      ...formData,
      lidgeld_periode_start: formData.lidgeld_periode_start ? new Date(formData.lidgeld_periode_start).toISOString() : (formData.lidgeld_betaald ? today.toISOString() : null),
      lidgeld_periode_eind: formData.lidgeld_periode_eind ? new Date(formData.lidgeld_periode_eind).toISOString() : (formData.lidgeld_betaald ? august31.toISOString() : null),
      bondslidgeld_periode_start: formData.bondslidgeld_periode_start ? new Date(formData.bondslidgeld_periode_start).toISOString() : (formData.bondslidgeld_betaald ? today.toISOString() : null),
      bondslidgeld_periode_eind: formData.bondslidgeld_periode_eind ? new Date(formData.bondslidgeld_periode_eind).toISOString() : (formData.bondslidgeld_betaald ? august31.toISOString() : null),
      jeugdlidgeld_periode_start: formData.jeugdlidgeld_periode_start ? new Date(formData.jeugdlidgeld_periode_start).toISOString() : (formData.jeugdlidgeld_betaald ? today.toISOString() : null),
      jeugdlidgeld_periode_eind: formData.jeugdlidgeld_periode_eind ? new Date(formData.jeugdlidgeld_periode_eind).toISOString() : (formData.jeugdlidgeld_betaald ? august31.toISOString() : null),
    }
    onSave(user.user_id, data)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-surface rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-border/50 shadow-sm">
        <div className="p-4">
          <h2 className="text-lg font-bold mb-3">Lidgeld bewerken - {user.voornaam} {user.achternaam}</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className={`grid gap-4 ${user.is_youth ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
              <div className="space-y-4">
                <h3 className="font-medium text-gray-900">Lidgeld</h3>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="lidgeld_betaald"
                    checked={formData.lidgeld_betaald}
                    onCheckedChange={(checked) => handleLidgeldChange(!!checked)}
                  />
                  <Label htmlFor="lidgeld_betaald">Betaald</Label>
                </div>
                <div>
                  <Label htmlFor="lidgeld_start" className="text-sm font-medium text-gray-700">Start datum</Label>
                  <Input
                    id="lidgeld_start"
                    type="date"
                    value={formData.lidgeld_periode_start}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      lidgeld_periode_start: e.target.value,
                      lidgeld_betaald: e.target.value ? true : prev.lidgeld_betaald
                    }))}
                  />
                </div>
                <div>
                  <Label htmlFor="lidgeld_eind" className="text-sm font-medium text-gray-700">Eind datum</Label>
                  <Input
                    id="lidgeld_eind"
                    type="date"
                    value={formData.lidgeld_periode_eind}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      lidgeld_periode_eind: e.target.value,
                      lidgeld_betaald: e.target.value ? true : prev.lidgeld_betaald
                    }))}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-medium text-gray-900">Bondslidgeld</h3>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="bondslidgeld_betaald"
                    checked={formData.bondslidgeld_betaald}
                    onCheckedChange={(checked) => handleBondslidgeldChange(!!checked)}
                  />
                  <Label htmlFor="bondslidgeld_betaald">Betaald</Label>
                </div>
                <div>
                  <Label htmlFor="bondslidgeld_start" className="text-sm font-medium text-gray-700">Start datum</Label>
                  <Input
                    id="bondslidgeld_start"
                    type="date"
                    value={formData.bondslidgeld_periode_start}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      bondslidgeld_periode_start: e.target.value,
                      bondslidgeld_betaald: e.target.value ? true : prev.bondslidgeld_betaald
                    }))}
                  />
                </div>
                <div>
                  <Label htmlFor="bondslidgeld_eind" className="text-sm font-medium text-gray-700">Eind datum</Label>
                  <Input
                    id="bondslidgeld_eind"
                    type="date"
                    value={formData.bondslidgeld_periode_eind}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      bondslidgeld_periode_eind: e.target.value,
                      bondslidgeld_betaald: e.target.value ? true : prev.bondslidgeld_betaald
                    }))}
                  />
                </div>
              </div>

              {user.is_youth && (
                <div className="space-y-4">
                  <h3 className="font-medium text-gray-900">Jeugdlidgeld</h3>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="jeugdlidgeld_betaald"
                      checked={formData.jeugdlidgeld_betaald}
                      onCheckedChange={(checked) => handleJeugdlidgeldChange(!!checked)}
                    />
                    <Label htmlFor="jeugdlidgeld_betaald">Betaald</Label>
                  </div>
                  <div>
                    <Label htmlFor="jeugdlidgeld_start" className="text-sm font-medium text-gray-700">Start datum</Label>
                    <Input
                      id="jeugdlidgeld_start"
                      type="date"
                      value={formData.jeugdlidgeld_periode_start}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        jeugdlidgeld_periode_start: e.target.value,
                        jeugdlidgeld_betaald: e.target.value ? true : prev.jeugdlidgeld_betaald
                      }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="jeugdlidgeld_eind" className="text-sm font-medium text-gray-700">Eind datum</Label>
                    <Input
                      id="jeugdlidgeld_eind"
                      type="date"
                      value={formData.jeugdlidgeld_periode_eind}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        jeugdlidgeld_periode_eind: e.target.value,
                        jeugdlidgeld_betaald: e.target.value ? true : prev.jeugdlidgeld_betaald
                      }))}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Annuleren
              </Button>
              <Button type="submit" variant="accent">
                Opslaan
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
