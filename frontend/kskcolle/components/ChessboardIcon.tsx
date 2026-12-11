/** Klein schaakbord-icoontje (4×4 dambordpatroon), in de stijl van de lucide-iconen. */
export default function ChessboardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <g fill="currentColor" stroke="none">
        <rect x="3" y="3" width="4.5" height="4.5" />
        <rect x="12" y="3" width="4.5" height="4.5" />
        <rect x="7.5" y="7.5" width="4.5" height="4.5" />
        <rect x="16.5" y="7.5" width="4.5" height="4.5" />
        <rect x="3" y="12" width="4.5" height="4.5" />
        <rect x="12" y="12" width="4.5" height="4.5" />
        <rect x="7.5" y="16.5" width="4.5" height="4.5" />
        <rect x="16.5" y="16.5" width="4.5" height="4.5" />
      </g>
    </svg>
  )
}
