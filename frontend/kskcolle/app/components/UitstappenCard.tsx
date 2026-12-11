"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Bus, CalendarDays, Check, ExternalLink, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "@/hooks/use-toast"
import { afmeldenUitstap, deelnemenUitstap, getUitstappen } from "../api/index"
import { useAuth } from "../contexts/auth"
import { hasRole } from "@/lib/roleUtils"
import { aanmeldenOpen, isVoorbij, type Uitstap } from "@/data/uitstap"
import { HomePanel } from "./HomePanel"

const MAX_ITEMS = 3

const profileHref = ({ voornaam, achternaam }: { voornaam: string; achternaam: string }) =>
  `/profile/${`${voornaam.toLowerCase()}_${achternaam.toLowerCase()}`.replace(/\s+/g, "_")}`

const fmtDatum = (u: Uitstap) =>
  [
    new Date(u.datum).toLocaleDateString("nl-BE", { weekday: "short", day: "numeric", month: "short" }),
    u.startuur,
  ]
    .filter(Boolean)
    .join(" · ")

/**
 * "Aankomende uitstappen" op de homepage: externe toernooien/activiteiten (beheerd in het
 * adminpaneel) met wie er meegaat. Leden melden zich hier aan of af.
 */
export default function UitstappenCard() {
  const { user } = useAuth()
  const { data: alle = [], mutate } = useSWR<Uitstap[]>("uitstappen", () => getUitstappen(), {
    revalidateOnFocus: false,
  })
  // Ook client-side: een uitstap verdwijnt zodra hij begonnen is, ook als de pagina al open stond
  const uitstappen = alle.filter((u) => !isVoorbij(u))

  if (uitstappen.length === 0) return null

  const isMember = hasRole(user, ["user", "admin", "bestuurslid"])

  return (
    <HomePanel icon={<Bus className="h-4 w-4" />} title="Aankomende uitstappen">
      <ul className="divide-y divide-neutral-200">
        {uitstappen.slice(0, MAX_ITEMS).map((u) => (
          <UitstapItem
            key={u.uitstap_id}
            u={u}
            userId={user?.user_id}
            isMember={isMember}
            onChange={(updated) => mutate(alle.map((x) => (x.uitstap_id === updated.uitstap_id ? updated : x)), false)}
          />
        ))}
      </ul>
      {!user && <p className="mt-2 text-[11px] text-neutral-500">Log in om je aan te melden.</p>}
    </HomePanel>
  )
}

function UitstapItem({
  u,
  userId,
  isMember,
  onChange,
}: {
  u: Uitstap
  userId?: number
  isMember: boolean
  onChange: (u: Uitstap) => void
}) {
  const [busy, setBusy] = useState(false)
  const [showList, setShowList] = useState(false)
  const joined = userId !== undefined && u.deelnemers.some((d) => d.user_id === userId)
  const open = aanmeldenOpen(u)

  const toggle = async () => {
    setBusy(true)
    try {
      onChange(joined ? await afmeldenUitstap(u.uitstap_id) : await deelnemenUitstap(u.uitstap_id))
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast({ title: "Dat lukte niet", description: message ?? "Probeer het later opnieuw.", variant: "destructive" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="py-2 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h3 className="truncate text-sm font-semibold text-textColor" title={u.beschrijving ?? u.titel}>
              {u.titel}
            </h3>
            {u.link && (
              <a
                href={u.link}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-neutral-400 hover:text-mainAccent"
                aria-label={`Meer info over ${u.titel}`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-neutral-600">
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              {fmtDatum(u)}
            </span>
            {u.locatie && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {u.locatie}
              </span>
            )}
          </div>
        </div>
        {isMember && (open || joined) && (
          <Button
            size="sm"
            variant={joined ? "outline" : "accent"}
            onClick={toggle}
            disabled={busy}
            title={joined ? "Klik om je af te melden" : undefined}
            className={`h-7 shrink-0 px-2.5 text-xs ${
              joined ? "border-neutral-300 bg-surface text-textColor hover:bg-neutral-100" : ""
            }`}
          >
            {joined ? (
              <>
                <Check className="mr-1 h-3.5 w-3.5" />
                Ingeschreven
              </>
            ) : (
              "Deelnemen"
            )}
          </Button>
        )}
      </div>
      <div className="mt-1 text-xs">
        {u.deelnemers.length === 0 ? (
          <span className="text-neutral-500">Nog geen deelnemers</span>
        ) : (
          <button
            type="button"
            onClick={() => setShowList(true)}
            className="text-neutral-700 underline underline-offset-2 transition-colors hover:text-mainAccent"
          >
            Deelnemers ({u.deelnemers.length})
          </button>
        )}
      </div>

      <Dialog open={showList} onOpenChange={setShowList}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-sm rounded-lg p-4 sm:p-5">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Deelnemers · {u.titel}</DialogTitle>
            <DialogDescription className="text-xs">
              {fmtDatum(u)}
              {u.locatie ? ` · ${u.locatie}` : ""} · {u.deelnemers.length} {u.deelnemers.length === 1 ? "deelnemer" : "deelnemers"}
            </DialogDescription>
          </DialogHeader>
          <ol className="max-h-[60vh] divide-y divide-neutral-100 overflow-y-auto rounded-lg border border-neutral-200">
            {u.deelnemers.map((d, i) => (
              <li key={d.user_id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{i + 1}.</span>
                <Link href={profileHref(d)} className="truncate text-textColor hover:text-mainAccent">
                  {d.voornaam} {d.achternaam}
                </Link>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </li>
  )
}
