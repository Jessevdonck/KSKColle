"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Menu, Shield } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useAuth } from "../../contexts/auth"
import { ADMIN_GROUPS, getAccessibleSections, hasPanelAccess } from "../sections"
import AdminNav from "./AdminNav"
import AdminOverview from "./AdminOverview"

const DEFAULT_SECTION = "dashboard"

/**
 * Adminpaneel: zijbalk met gegroepeerde onderdelen (desktop) of uitschuifmenu (mobiel),
 * met de actieve sectie in het hoofdvak. De actieve sectie staat in de URL-hash (#users, …).
 * Nieuwe onderdelen voeg je toe in ../sections.tsx.
 */
export default function AdminPage() {
  const { user } = useAuth()
  const sections = useMemo(() => getAccessibleSections(user), [user])
  const [activeId, setActiveId] = useState(DEFAULT_SECTION)
  const [mobileOpen, setMobileOpen] = useState(false)

  // Hash <-> actieve sectie (alleen secties met eigen inhoud, geen externe links)
  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash.slice(1)
      const valid = sections.some((s) => s.id === hash && !s.href)
      setActiveId(valid ? hash : DEFAULT_SECTION)
    }
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [sections])

  const select = useCallback((id: string) => {
    setActiveId(id)
    if (window.location.hash.slice(1) !== id) {
      window.history.pushState(null, "", `#${id}`)
    }
    window.scrollTo({ top: 0 })
  }, [])

  if (!hasPanelAccess(user)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="max-w-sm rounded-lg border border-border/60 bg-surface p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-mainAccent/10">
            <Shield className="h-6 w-6 text-mainAccent" />
          </div>
          <h2 className="mb-1.5 text-lg font-semibold text-gray-900">Geen toegang</h2>
          <p className="text-sm text-gray-600">Je hebt geen rechten voor het adminpaneel.</p>
        </div>
      </div>
    )
  }

  const active = sections.find((s) => s.id === activeId) ?? sections[0]
  const groupLabel = ADMIN_GROUPS.find((g) => g.id === active.group)?.label
  const ActiveComponent = active.component

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-8">
        {/* Zijbalk (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pb-6 pr-1">
            <div className="mb-4 flex items-center gap-2 px-2.5">
              <Shield className="h-4 w-4 text-mainAccent" />
              <span className="text-sm font-semibold text-gray-900">Adminpaneel</span>
            </div>
            <AdminNav sections={sections} activeId={active.id} onSelect={select} />
          </div>
        </aside>

        <main className="min-w-0">
          {/* Mobiele navigatie */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="mb-4 flex w-full items-center gap-3 rounded-lg border border-border/60 bg-surface px-3 py-2.5 text-left shadow-sm lg:hidden"
          >
            <Menu className="h-4 w-4 text-mainAccent" />
            <span className="flex-1 text-sm font-medium text-gray-900">Adminmenu</span>
            <span className="truncate text-xs text-gray-500">{active.label}</span>
          </button>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="w-[85vw] max-w-xs overflow-y-auto">
              <SheetHeader className="mb-4 text-left">
                <SheetTitle className="flex items-center gap-2 text-base">
                  <Shield className="h-4 w-4 text-mainAccent" />
                  Adminpaneel
                </SheetTitle>
              </SheetHeader>
              <AdminNav
                sections={sections}
                activeId={active.id}
                onSelect={select}
                onNavigate={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>

          {/* Paginakop */}
          <header className="mb-5 border-b border-border/60 pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-mainAccent">{groupLabel}</p>
            <h1 className="mt-0.5 text-xl font-semibold text-gray-900 md:text-2xl">{active.label}</h1>
            <p className="mt-0.5 text-sm text-gray-600">{active.description}</p>
          </header>

          {active.id === DEFAULT_SECTION ? (
            <AdminOverview user={user} sections={sections} onSelect={select} />
          ) : ActiveComponent ? (
            <ActiveComponent key={active.id} />
          ) : null}
        </main>
      </div>
    </div>
  )
}
