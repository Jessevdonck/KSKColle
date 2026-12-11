import type { ReactNode } from "react"

/** Kaart in de zijkolom van de homepage (naast de newsfeed). */
export function HomePanel({
  icon,
  title,
  action,
  children,
  className = "",
}: {
  icon: ReactNode
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-xl border border-neutral-200 bg-surface p-3 text-textColor shadow-sm ${className}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-mainAccent">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
