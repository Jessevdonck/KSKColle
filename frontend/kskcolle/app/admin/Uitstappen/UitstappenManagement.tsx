"use client"

import { useState } from "react"
import useSWR from "swr"
import { format } from "date-fns"
import { nl } from "date-fns/locale"
import { Bus, CalendarDays, Clock, ExternalLink, MapPin, Pencil, Plus, Trash2, Users, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "@/hooks/use-toast"
import { createUitstap, deleteUitstap, getUitstappen, removeUitstapDeelnemer, updateUitstap } from "@/app/api/index"
import { isVoorbij, type Uitstap } from "@/data/uitstap"
import PlayerLink from "@/app/components/PlayerLink"

type FormState = {
  titel: string
  datum: string
  startuur: string
  locatie: string
  beschrijving: string
  link: string
  deadline: string
}

const EMPTY: FormState = { titel: "", datum: "", startuur: "", locatie: "", beschrijving: "", link: "", deadline: "" }

const toDateInput = (d: string | null) => (d ? format(new Date(d), "yyyy-MM-dd") : "")

const toForm = (u: Uitstap): FormState => ({
  titel: u.titel,
  datum: toDateInput(u.datum),
  startuur: u.startuur ?? "",
  locatie: u.locatie ?? "",
  beschrijving: u.beschrijving ?? "",
  link: u.link ?? "",
  deadline: toDateInput(u.deadline),
})

const errorMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Er ging iets mis."

/**
 * Beheer van uitstappen (externe toernooien/activiteiten) die op de homepage staan,
 * met de lijst van leden die zich aanmeldden.
 */
export default function UitstappenManagement() {
  const { data: uitstappen = [], mutate, isLoading } = useSWR<Uitstap[]>("uitstappen-admin", () => getUitstappen(true))
  const [editing, setEditing] = useState<Uitstap | "new" | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [showPast, setShowPast] = useState(false)

  // Voorbij zodra het startuur verstreken is; die staan apart (ingeklapt)
  const upcoming = uitstappen.filter((u) => !isVoorbij(u))
  const past = uitstappen.filter(isVoorbij).reverse()

  const openNew = () => {
    setForm(EMPTY)
    setEditing("new")
  }
  const openEdit = (u: Uitstap) => {
    setForm(toForm(u))
    setEditing(u)
  }

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.titel.trim() || !form.datum) return
    setSaving(true)
    try {
      const body = { ...form, deadline: form.deadline || null }
      if (editing === "new") await createUitstap(body)
      else if (editing) await updateUitstap(editing.uitstap_id, body)
      toast({ title: editing === "new" ? "Uitstap toegevoegd" : "Uitstap opgeslagen" })
      setEditing(null)
      mutate()
    } catch (error) {
      toast({ title: "Opslaan mislukt", description: errorMessage(error), variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const remove = async (u: Uitstap) => {
    if (!confirm(`"${u.titel}" verwijderen? Ook de ${u.deelnemers.length} aanmelding(en) verdwijnen.`)) return
    try {
      await deleteUitstap(u.uitstap_id)
      toast({ title: "Uitstap verwijderd" })
      mutate()
    } catch (error) {
      toast({ title: "Verwijderen mislukt", description: errorMessage(error), variant: "destructive" })
    }
  }

  const removeDeelnemer = async (u: Uitstap, userId: number, naam: string) => {
    if (!confirm(`${naam} afmelden voor "${u.titel}"?`)) return
    try {
      await removeUitstapDeelnemer(u.uitstap_id, userId)
      mutate()
    } catch (error) {
      toast({ title: "Afmelden mislukt", description: errorMessage(error), variant: "destructive" })
    }
  }

  return (
    <div className="overflow-hidden rounded-lg bg-surface border border-border/50 shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border/50 bg-surface px-4 py-2.5">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
            <Bus className="text-mainAccent h-4 w-4" />
            Uitstappen
          </h2>
          <p className="text-xs text-muted-foreground">Externe toernooien en activiteiten op de homepage; leden melden zich daar aan</p>
        </div>
        <Button size="sm" variant="secondary" onClick={openNew} className="shrink-0">
          <Plus className="mr-1 h-4 w-4" />
          Nieuwe uitstap
        </Button>
      </div>

      <div className="space-y-2 p-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Laden…</p>
        ) : upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">Geen komende uitstappen. Voeg er een toe met &ldquo;Nieuwe uitstap&rdquo;.</p>
        ) : (
          upcoming.map((u) => <UitstapRow key={u.uitstap_id} u={u} onEdit={openEdit} onDelete={remove} onRemoveDeelnemer={removeDeelnemer} />)
        )}

        {past.length > 0 && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowPast((v) => !v)}
              className="text-xs font-medium text-muted-foreground hover:text-mainAccent"
            >
              {showPast ? "Verberg" : "Toon"} voorbije uitstappen ({past.length})
            </button>
            {showPast && (
              <div className="mt-2 space-y-2 opacity-75">
                {past.map((u) => (
                  <UitstapRow key={u.uitstap_id} u={u} onEdit={openEdit} onDelete={remove} onRemoveDeelnemer={removeDeelnemer} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-lg rounded-lg">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Nieuwe uitstap" : "Uitstap bewerken"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <Field label="Titel *">
              <Input value={form.titel} onChange={set("titel")} placeholder="bv. BK Blitz" required maxLength={191} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Datum *">
                <Input type="date" value={form.datum} onChange={set("datum")} required />
              </Field>
              <Field label="Startuur">
                <Input type="time" value={form.startuur} onChange={set("startuur")} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Locatie">
                <Input value={form.locatie} onChange={set("locatie")} placeholder="bv. Lokeren" maxLength={191} />
              </Field>
              <Field label="Aanmelden tot">
                <Input type="date" value={form.deadline} onChange={set("deadline")} />
              </Field>
            </div>
            <Field label="Link (info of inschrijving)">
              <Input type="url" value={form.link} onChange={set("link")} placeholder="https://…" maxLength={191} />
            </Field>
            <Field label="Beschrijving">
              <Textarea value={form.beschrijving} onChange={set("beschrijving")} rows={3} maxLength={5000} />
            </Field>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Annuleren
              </Button>
              <Button type="submit" variant="accent" disabled={saving}>
                {saving ? "Opslaan…" : "Opslaan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  )
}

function UitstapRow({
  u,
  onEdit,
  onDelete,
  onRemoveDeelnemer,
}: {
  u: Uitstap
  onEdit: (u: Uitstap) => void
  onDelete: (u: Uitstap) => void
  onRemoveDeelnemer: (u: Uitstap, userId: number, naam: string) => void
}) {
  return (
    <div className="rounded-lg border border-neutral-200 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-textColor">{u.titel}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {format(new Date(u.datum), "EEEE d MMMM yyyy", { locale: nl })}
            </span>
            {u.startuur && (
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {u.startuur}
              </span>
            )}
            {u.locatie && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {u.locatie}
              </span>
            )}
            {u.deadline && <span>Aanmelden tot {format(new Date(u.deadline), "d MMM", { locale: nl })}</span>}
            {u.link && (
              <a href={u.link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:text-mainAccent">
                <ExternalLink className="h-3.5 w-3.5" />
                Link
              </a>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onEdit(u)} aria-label="Bewerken">
            <Pencil className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600 hover:text-red-700" onClick={() => onDelete(u)} aria-label="Verwijderen">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="mt-2">
        <div className="mb-1 flex items-center gap-1 text-xs font-medium text-gray-700">
          <Users className="h-3.5 w-3.5 text-mainAccent" />
          Deelnemers ({u.deelnemers.length})
        </div>
        {u.deelnemers.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nog niemand aangemeld.</p>
        ) : (
          <div className="flex flex-wrap gap-1">
            {u.deelnemers.map((d) => {
              const naam = `${d.voornaam} ${d.achternaam}`
              return (
                <span key={d.user_id} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 py-0.5 pl-2 pr-1 text-xs">
                  <PlayerLink voornaam={d.voornaam} achternaam={d.achternaam} />
                  <button
                    type="button"
                    onClick={() => onRemoveDeelnemer(u, d.user_id, naam)}
                    className="rounded-full p-0.5 text-gray-400 hover:bg-neutral-200 hover:text-red-600"
                    aria-label={`${naam} afmelden`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
