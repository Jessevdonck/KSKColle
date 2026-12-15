/**
 * Winstkans van een nog te spelen partij: een dunne balk in schaakkleuren (wit links,
 * remise grijs, zwart rechts), zonder percentages. De percentages en de uitleg staan in
 * het detailvenster van de partij.
 */
export default function WinChanceBar({
  white,
  draw = 0,
  className = "",
}: {
  white: number
  draw?: number
  className?: string
}) {
  const w = Math.round(white * 100)
  const d = Math.round(draw * 100)
  return (
    <div
      className={`flex h-1.5 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-neutral-300 ${className}`}
      role="img"
      aria-label={`Winstkans: wit ${w}%, remise ${d}%, zwart ${100 - w - d}%`}
    >
      <div className="h-full bg-white" style={{ width: `${w}%` }} />
      {d > 0 && <div className="h-full bg-neutral-400" style={{ width: `${d}%` }} />}
    </div>
  )
}
