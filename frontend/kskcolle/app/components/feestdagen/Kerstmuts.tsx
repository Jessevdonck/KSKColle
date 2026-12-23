/**
 * Kerstmuts voor op de laatste e van "KSK Colle". 100 eenheden = 1em; de bontrand volgt de ronding van de e
 * (cirkel met middelpunt 50,60), zodat er geen opening tussen letter en muts zit.
 * Staat in het relatieve element rond de titel en schaalt mee met de lettergrootte.
 */
export default function Kerstmuts() {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="pointer-events-none absolute -right-[0.21em] top-1/2 -mt-[0.51em] h-[1em] w-[1em] overflow-visible drop-shadow-lg"
    >
      <g transform="rotate(16 50 60)">
        <path d="M27 42C28 22 38 8 53 7c14-1 25 9 27 28L73 42A29 29 0 0 0 27 42Z" fill="#d0202e" />
        <path d="M62 21c7 3 11 9 12 19l6-5c-2-8-8-13-18-14Z" fill="#a51622" />
        <path d="M27 42A29 29 0 0 1 73 42" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
        <circle cx="80" cy="35" r="7" fill="#fff" />
      </g>
    </svg>
  )
}
