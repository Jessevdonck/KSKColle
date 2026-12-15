"use client"

import type { Dispatch, SetStateAction } from "react"
import { format } from "date-fns"
import { Euro } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import type { User } from "@/data/types"

/* Lidgeld-, bondslidgeld- en jeugdlidgeldvelden, gedeeld door aanmaken en bewerken van een speler. */

export const getAugust31st = () => {
  const today = new Date()
  const y = today.getFullYear()
  const m = today.getMonth()
  const d = today.getDate()
  const yearForAug = m > 7 || (m === 7 && d > 31) ? y + 1 : y
  return new Date(yearForAug, 7, 31)
}

export type LidgeldFormState = ReturnType<typeof initLidgeldState>

/** Formulierwaarden (yyyy-MM-dd) uit een speler; zonder speler alles leeg. */
export function initLidgeldState(u: Partial<User> = {}) {
  return {
    lidgeld_betaald: Boolean(u.lidgeld_betaald),
    lidgeld_periode_start: u.lidgeld_periode_start ? format(new Date(u.lidgeld_periode_start), "yyyy-MM-dd") : "",
    lidgeld_periode_eind: u.lidgeld_periode_eind ? format(new Date(u.lidgeld_periode_eind), "yyyy-MM-dd") : "",
    bondslidgeld_betaald: Boolean(u.bondslidgeld_betaald),
    bondslidgeld_periode_start: u.bondslidgeld_periode_start
      ? format(new Date(u.bondslidgeld_periode_start), "yyyy-MM-dd")
      : "",
    bondslidgeld_periode_eind: u.bondslidgeld_periode_eind
      ? format(new Date(u.bondslidgeld_periode_eind), "yyyy-MM-dd")
      : "",
    jeugdlidgeld_betaald: Boolean(u.jeugdlidgeld_betaald ?? false),
    jeugdlidgeld_periode_start: u.jeugdlidgeld_periode_start
      ? format(new Date(u.jeugdlidgeld_periode_start), "yyyy-MM-dd")
      : "",
    jeugdlidgeld_periode_eind: u.jeugdlidgeld_periode_eind
      ? format(new Date(u.jeugdlidgeld_periode_eind), "yyyy-MM-dd")
      : "",
  }
}

/** Payload voor PUT /lidgeld/:id. Betaald zonder datums = vandaag t.e.m. 31 augustus. */
export function buildLidgeldApiPayload(
  form: LidgeldFormState,
) {
  const today = new Date()
  const august31 = getAugust31st()
  return {
    lidgeld_periode_start: form.lidgeld_periode_start
      ? new Date(form.lidgeld_periode_start).toISOString()
      : form.lidgeld_betaald
        ? today.toISOString()
        : null,
    lidgeld_periode_eind: form.lidgeld_periode_eind
      ? new Date(form.lidgeld_periode_eind).toISOString()
      : form.lidgeld_betaald
        ? august31.toISOString()
        : null,
    bondslidgeld_periode_start: form.bondslidgeld_periode_start
      ? new Date(form.bondslidgeld_periode_start).toISOString()
      : form.bondslidgeld_betaald
        ? today.toISOString()
        : null,
    bondslidgeld_periode_eind: form.bondslidgeld_periode_eind
      ? new Date(form.bondslidgeld_periode_eind).toISOString()
      : form.bondslidgeld_betaald
        ? august31.toISOString()
        : null,
    jeugdlidgeld_periode_start: form.jeugdlidgeld_periode_start
      ? new Date(form.jeugdlidgeld_periode_start).toISOString()
      : form.jeugdlidgeld_betaald
        ? today.toISOString()
        : null,
    jeugdlidgeld_periode_eind: form.jeugdlidgeld_periode_eind
      ? new Date(form.jeugdlidgeld_periode_eind).toISOString()
      : form.jeugdlidgeld_betaald
        ? august31.toISOString()
        : null,
    lidgeld_betaald: form.lidgeld_betaald,
    bondslidgeld_betaald: form.bondslidgeld_betaald,
    jeugdlidgeld_betaald: form.jeugdlidgeld_betaald,
  }
}

/** Heeft het formulier iets ingevuld (anders hoeft er niets opgeslagen te worden)? */
export const hasLidgeldInput = (form: LidgeldFormState) =>
  Object.values(form).some((v) => v === true || (typeof v === "string" && v !== ""))

export default function LidgeldFields({
  form,
  setForm,
  isYouth,
}: {
  form: LidgeldFormState
  setForm: Dispatch<SetStateAction<LidgeldFormState>>
  isYouth: boolean
}) {
  return (
    <div className="bg-surface rounded-lg p-3 border border-neutral-200">
      <h3 className="text-sm font-semibold text-mainAccent mb-2.5 flex items-center gap-2">
        <Euro className="h-3.5 w-3.5" />
        Lidgeld en bondslidgeld
      </h3>
      <div
        className={`grid gap-4 ${isYouth ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 md:grid-cols-2"}`}
      >
        <div className="space-y-3 rounded-md bg-neutral-50 p-3 border border-neutral-200">
          <h4 className="text-xs font-medium text-textColor">Club lidgeld</h4>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="lf_lidgeld"
              checked={form.lidgeld_betaald}
              onCheckedChange={(checked) => {
                const today = new Date()
                const aug = getAugust31st()
                setForm((prev) => ({
                  ...prev,
                  lidgeld_betaald: !!checked,
                  lidgeld_periode_start:
                    checked && !prev.lidgeld_periode_start ? format(today, "yyyy-MM-dd") : prev.lidgeld_periode_start,
                  lidgeld_periode_eind:
                    checked && !prev.lidgeld_periode_eind ? format(aug, "yyyy-MM-dd") : prev.lidgeld_periode_eind,
                }))
              }}
            />
            <Label htmlFor="lf_lidgeld" className="text-xs font-medium text-gray-700">
              Betaald
            </Label>
          </div>
          <div>
            <Label className="text-xs text-gray-700">Start</Label>
            <Input
              type="date"
              className="mt-1 text-sm"
              value={form.lidgeld_periode_start}
              onChange={(e) => setForm((p) => ({ ...p, lidgeld_periode_start: e.target.value }))}
            />
          </div>
          <div>
            <Label className="text-xs text-gray-700">Einde</Label>
            <Input
              type="date"
              className="mt-1 text-sm"
              value={form.lidgeld_periode_eind}
              onChange={(e) => setForm((p) => ({ ...p, lidgeld_periode_eind: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-3 rounded-md bg-neutral-50 p-3 border border-neutral-200">
          <h4 className="text-xs font-medium text-textColor">Bondslidgeld</h4>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="lf_bonds"
              checked={form.bondslidgeld_betaald}
              onCheckedChange={(checked) => {
                const today = new Date()
                const aug = getAugust31st()
                setForm((prev) => ({
                  ...prev,
                  bondslidgeld_betaald: !!checked,
                  bondslidgeld_periode_start:
                    checked && !prev.bondslidgeld_periode_start
                      ? format(today, "yyyy-MM-dd")
                      : prev.bondslidgeld_periode_start,
                  bondslidgeld_periode_eind:
                    checked && !prev.bondslidgeld_periode_eind ? format(aug, "yyyy-MM-dd") : prev.bondslidgeld_periode_eind,
                }))
              }}
            />
            <Label htmlFor="lf_bonds" className="text-xs font-medium text-gray-700">
              Betaald
            </Label>
          </div>
          <div>
            <Label className="text-xs text-gray-700">Start</Label>
            <Input
              type="date"
              className="mt-1 text-sm"
              value={form.bondslidgeld_periode_start}
              onChange={(e) =>
                setForm((p) => ({ ...p, bondslidgeld_periode_start: e.target.value }))
              }
            />
          </div>
          <div>
            <Label className="text-xs text-gray-700">Einde</Label>
            <Input
              type="date"
              className="mt-1 text-sm"
              value={form.bondslidgeld_periode_eind}
              onChange={(e) =>
                setForm((p) => ({ ...p, bondslidgeld_periode_eind: e.target.value }))
              }
            />
          </div>
        </div>

        {isYouth && (
          <div className="space-y-3 rounded-md bg-neutral-50 p-3 border border-neutral-200">
            <h4 className="text-xs font-medium text-textColor">Jeugdlidgeld</h4>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="lf_jeugd"
                checked={form.jeugdlidgeld_betaald}
                onCheckedChange={(checked) => {
                  const t = new Date()
                  const y = t.getFullYear()
                  const mo = t.getMonth()
                  const da = t.getDate()
                  const yearAug = mo > 7 || (mo === 7 && da > 31) ? y + 1 : y
                  const aug = new Date(yearAug, 7, 31)
                  setForm((prev) => ({
                    ...prev,
                    jeugdlidgeld_betaald: !!checked,
                    jeugdlidgeld_periode_start:
                      checked && !prev.jeugdlidgeld_periode_start ? format(t, "yyyy-MM-dd") : prev.jeugdlidgeld_periode_start,
                    jeugdlidgeld_periode_eind:
                      checked && !prev.jeugdlidgeld_periode_eind ? format(aug, "yyyy-MM-dd") : prev.jeugdlidgeld_periode_eind,
                  }))
                }}
              />
              <Label htmlFor="lf_jeugd" className="text-xs font-medium text-gray-700">
                Betaald
              </Label>
            </div>
            <div>
              <Label className="text-xs text-gray-700">Start</Label>
              <Input
                type="date"
                className="mt-1 text-sm"
                value={form.jeugdlidgeld_periode_start}
                onChange={(e) =>
                  setForm((p) => ({ ...p, jeugdlidgeld_periode_start: e.target.value }))
                }
              />
            </div>
            <div>
              <Label className="text-xs text-gray-700">Einde</Label>
              <Input
                type="date"
                className="mt-1 text-sm"
                value={form.jeugdlidgeld_periode_eind}
                onChange={(e) =>
                  setForm((p) => ({ ...p, jeugdlidgeld_periode_eind: e.target.value }))
                }
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
