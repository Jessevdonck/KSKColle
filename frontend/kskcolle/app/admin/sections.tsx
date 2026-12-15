"use client"

import dynamic from "next/dynamic"
import type { ComponentType } from "react"
import type { LucideIcon } from "lucide-react"
import {
  LayoutDashboard,
  Users,
  Euro,
  Trophy,
  Upload,
  CalendarDays,
  Bus,
  Puzzle,
  FileText,
  Palette,
} from "lucide-react"
import type { User } from "@/data/types"
import { isAdmin, isBoardMember, isPuzzleMaster, canManageArticles } from "@/lib/roleUtils"

/* -------------------------------------------------------------------------- */
/*  Adminpaneel – centraal register                                           */
/*                                                                            */
/*  Een nieuwe beheerpagina toevoegen = één entry in ADMIN_SECTIONS.          */
/*  Navigatie (zijbalk + mobiel menu), zoekfunctie, toegangscontrole en het   */
/*  overzicht op het dashboard worden hier automatisch uit opgebouwd.         */
/* -------------------------------------------------------------------------- */

export type AdminGroupId = "algemeen" | "leden" | "competitie" | "activiteiten" | "inhoud" | "website"

/** Volgorde van de groepen in de navigatie. */
export const ADMIN_GROUPS: { id: AdminGroupId; label: string }[] = [
  { id: "algemeen", label: "Algemeen" },
  { id: "leden", label: "Leden" },
  { id: "competitie", label: "Competitie" },
  { id: "activiteiten", label: "Activiteiten" },
  { id: "inhoud", label: "Inhoud" },
  { id: "website", label: "Website" },
]

export type AdminSection = {
  /** Gebruikt in de URL-hash (#id). Niet wijzigen voor bestaande secties: bladwijzers breken anders. */
  id: string
  label: string
  /** Korte uitleg, getoond in de paginakop en op het overzicht. */
  description: string
  icon: LucideIcon
  group: AdminGroupId
  /** Wie mag deze sectie zien? */
  canAccess: (user: User | null | undefined) => boolean
  /** Extra zoektermen voor de zoekbalk in de navigatie. */
  keywords?: string[]
  /** Inhoud van de sectie (lazy geladen). */
  component?: ComponentType
  /** Of: een link naar een aparte pagina buiten het paneel. */
  href?: string
  /** Niet tonen in de "alle onderdelen"-lijst op het overzicht. */
  hideOnOverview?: boolean
}

const adminOnly = (user: User | null | undefined) => isAdmin(user)
const adminOrBoard = (user: User | null | undefined) => isAdmin(user) || isBoardMember(user)

function SectionLoading() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-mainAccent" />
    </div>
  )
}

const lazy = (loader: () => Promise<{ default: ComponentType<any> }>) =>
  dynamic(loader, { ssr: false, loading: SectionLoading })

const LidgeldSection = lazy(() =>
  import("./Users/LidgeldManagement").then((m) => ({
    default: function LidgeldEmbedded() {
      const Lidgeld = m.default
      return <Lidgeld embedded />
    },
  }))
)

export const ADMIN_SECTIONS: AdminSection[] = [
  {
    id: "dashboard",
    label: "Overzicht",
    description: "Snelle blik op de club en alle beheeronderdelen",
    icon: LayoutDashboard,
    group: "algemeen",
    canAccess: () => true,
    hideOnOverview: true,
  },

  // Leden
  {
    id: "users",
    label: "Leden",
    description: "Spelers toevoegen, bewerken en rollen toekennen",
    icon: Users,
    group: "leden",
    canAccess: adminOnly,
    keywords: ["spelers", "gebruikers", "rollen", "email"],
    component: lazy(() => import("./Users/UsersManagement")),
  },
  {
    id: "lidgeld",
    label: "Lidgeld",
    description: "Lidgeld, jeugdlidgeld en bondslidgeld opvolgen",
    icon: Euro,
    group: "leden",
    canAccess: adminOrBoard,
    keywords: ["betalingen", "bondslidgeld", "jeugd"],
    component: LidgeldSection,
  },

  // Competitie
  {
    id: "tournaments",
    label: "Toernooien",
    description: "Toernooien, rondes, paringen en resultaten beheren",
    icon: Trophy,
    group: "competitie",
    canAccess: adminOnly,
    keywords: ["rondes", "paringen", "uitslagen", "inhaal", "megaschaak"],
    component: lazy(() => import("./Tournaments/TournamentsManagement")),
  },
  {
    id: "sevilla",
    label: "Sevilla-import",
    description: "Toernooigegevens importeren vanuit een Sevilla-export (.json)",
    icon: Upload,
    group: "competitie",
    canAccess: adminOnly,
    keywords: ["import", "json"],
    component: lazy(() => import("./SevillaImport/SevillaImport")),
  },

  // Activiteiten
  {
    id: "calendar",
    label: "Kalender",
    description: "Activiteiten en jeugdlessen op de kalender plaatsen",
    icon: CalendarDays,
    group: "activiteiten",
    canAccess: adminOnly,
    keywords: ["evenementen", "jeugd", "lessen"],
    component: lazy(() => import("./Calendar/CalendarManagement")),
  },
  {
    id: "uitstappen",
    label: "Uitstappen",
    description: "Externe toernooien en uitstappen waarvoor leden zich inschrijven",
    icon: Bus,
    group: "activiteiten",
    canAccess: adminOnly,
    keywords: ["extern", "inschrijvingen"],
    component: lazy(() => import("./Uitstappen/UitstappenManagement")),
  },

  // Inhoud
  {
    id: "puzzles",
    label: "Puzzels",
    description: "Nieuwe schaakpuzzels aanmaken",
    icon: Puzzle,
    group: "inhoud",
    canAccess: (user) => isPuzzleMaster(user),
    component: lazy(() => import("./puzzles/components/PuzzleCreator")),
  },
  {
    id: "articles",
    label: "Artikels",
    description: "Nieuwsberichten schrijven en bewerken",
    icon: FileText,
    group: "inhoud",
    canAccess: (user) => canManageArticles(user),
    keywords: ["nieuws", "berichten"],
    href: "/articles",
  },

  // Website
  {
    id: "settings",
    label: "Kleuren",
    description: "Hoofdkleuren van de website aanpassen",
    icon: Palette,
    group: "website",
    canAccess: adminOnly,
    keywords: ["instellingen", "thema", "stijl"],
    component: lazy(() => import("./Settings/ColorSettings")),
  },
]

/** Secties die deze gebruiker mag zien, in registervolgorde. */
export function getAccessibleSections(user: User | null | undefined): AdminSection[] {
  if (!user) return []
  return ADMIN_SECTIONS.filter((s) => s.canAccess(user))
}

/** Toegang tot het paneel = minstens één echte beheersectie naast het overzicht. */
export function hasPanelAccess(user: User | null | undefined): boolean {
  return getAccessibleSections(user).some((s) => s.id !== "dashboard")
}

/** Secties gegroepeerd volgens ADMIN_GROUPS; lege groepen vallen weg. */
export function groupSections(sections: AdminSection[]) {
  return ADMIN_GROUPS.map((group) => ({
    ...group,
    sections: sections.filter((s) => s.group === group.id),
  })).filter((g) => g.sections.length > 0)
}

export function matchesQuery(section: AdminSection, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const group = ADMIN_GROUPS.find((g) => g.id === section.group)?.label ?? ""
  return [section.label, section.description, group, ...(section.keywords ?? [])].some((t) =>
    t.toLowerCase().includes(q)
  )
}
