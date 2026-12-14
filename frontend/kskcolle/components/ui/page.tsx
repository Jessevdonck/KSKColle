import * as React from "react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Bouwstenen voor de moderne paginastijl (zoals op de profielpagina): een smalle
 * paginacontainer, een compacte paginakop en witte kaarten met een kleine kop.
 */

const WIDTHS = {
  wide: "max-w-[1400px]",
  default: "max-w-6xl",
  narrow: "max-w-3xl",
} as const

/** Paginacontainer: gecentreerd, compacte marges */
export function PageShell({
  width = "wide",
  className,
  children,
}: {
  width?: keyof typeof WIDTHS
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("mx-auto min-h-screen px-3 py-4 md:px-4 md:py-5", WIDTHS[width], className)}>
      {children}
    </div>
  )
}

/** Paginakop: icoon + titel links, eventueel acties rechts */
export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  actions,
  className,
}: {
  icon?: LucideIcon
  title: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2", className)}>
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900 md:text-2xl">
          {Icon && <Icon className="h-5 w-5 shrink-0 text-mainAccent md:h-6 md:w-6" />}
          <span className="min-w-0">{title}</span>
        </h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Witte kaart met optionele kop (icoon, titel, acties) */
export function Panel({
  icon: Icon,
  title,
  subtitle,
  actions,
  flush = false,
  className,
  bodyClassName,
  children,
}: {
  icon?: LucideIcon
  title?: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  /** Inhoud zonder binnenmarge (tabellen, lijsten), gescheiden van de kop door een lijn */
  flush?: boolean
  className?: string
  bodyClassName?: string
  children?: React.ReactNode
}) {
  const hasHeader = Boolean(title || actions)
  return (
    <section
      className={cn(
        "overflow-hidden rounded-lg border border-border/50 bg-surface text-card-foreground shadow-sm",
        className,
      )}
    >
      {hasHeader && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 px-4 py-3",
            flush && "border-b border-border/50",
          )}
        >
          <div className="min-w-0">
            {title && (
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                {Icon && <Icon className="h-4 w-4 shrink-0 text-mainAccent" />}
                <span className="min-w-0">{title}</span>
              </h2>
            )}
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn(flush ? "" : hasHeader ? "px-4 pb-4" : "p-4", bodyClassName)}>{children}</div>
    </section>
  )
}
