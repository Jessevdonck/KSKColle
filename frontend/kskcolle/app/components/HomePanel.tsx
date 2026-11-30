import type { ReactNode } from "react"

/** Glazen paneel in de zijkolom van de homepage (op de clubfoto). */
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
    <section className={`rounded-xl border border-white/15 bg-black/40 p-3 text-white shadow-lg backdrop-blur-md ${className}`}>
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
