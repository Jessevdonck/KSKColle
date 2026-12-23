import styles from "./Feestdagen.module.css"

const BOOG_BREEDTE = 240
const BOOG_DIEPTE = 30
// Genoeg bogen voor heel brede schermen; wat niet past, valt buiten beeld
const AANTAL_BOGEN = 16
const NAALDEN_PER_LAAG = 210
// Warm wit licht, met kleine verschillen zodat het niet te strak oogt
const TINTEN = ["#ffd27a", "#ffe2a8", "#ffc55c"]
const LAMPJES_PER_BOOG = 6

/** Hoogte van de slinger op positie t (0 tot 1) in een boog. */
const boogY = (t: number) => 6 + 4 * BOOG_DIEPTE * t * (1 - t)

/** Dennennaalden langs de boog; vaste spreiding, zodat server en browser hetzelfde tekenen. */
const naalden = (verschuiving: number) =>
  Array.from({ length: NAALDEN_PER_LAAG }, (_, i) => {
    const t = (i + verschuiving) / NAALDEN_PER_LAAG
    const hoek = ((i * 137 + verschuiving * 90) % 360) * (Math.PI / 180)
    const lengte = 7 + ((i * 7) % 6)
    const x = t * BOOG_BREEDTE
    const y = boogY(t)
    return `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(hoek) * lengte).toFixed(1)} ${(Math.sin(hoek) * lengte).toFixed(1)}`
  }).join("")

const NAALDEN_DONKER = naalden(0)
const NAALDEN_LICHT = naalden(0.5)
const BOOG = `M0 6Q${BOOG_BREEDTE / 2} ${6 + 2 * BOOG_DIEPTE} ${BOOG_BREEDTE} 6`

/** Dennenslinger met lampjes langs de bovenrand van het startscherm. */
export default function Kerstslinger() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center overflow-hidden">
      <svg width="0" height="0" className="absolute">
        <defs>
          <g id="kerstslinger-boog" fill="none" strokeLinecap="round">
            <path d={BOOG} stroke="#12301b" strokeWidth="10" />
            <path d={NAALDEN_DONKER} stroke="#1b4727" strokeWidth="1.8" />
            <path d={NAALDEN_LICHT} stroke="#3a7a47" strokeWidth="1.1" />
          </g>
          {TINTEN.map((kleur) => (
            <radialGradient key={kleur} id={`kerstgloed-${kleur.slice(1)}`}>
              <stop offset="0%" stopColor={kleur} stopOpacity="0.85" />
              <stop offset="35%" stopColor="#ffb547" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#ffb547" stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
      </svg>
      {Array.from({ length: AANTAL_BOGEN }, (_, boog) => (
        <svg key={boog} width={BOOG_BREEDTE} height="70" className="shrink-0 overflow-visible">
          <use href="#kerstslinger-boog" />
          {Array.from({ length: LAMPJES_PER_BOOG }, (_, i) => {
            const kleur = TINTEN[i % TINTEN.length]
            const t = (i + 0.5) / LAMPJES_PER_BOOG
            const x = t * BOOG_BREEDTE
            const y = boogY(t) + 9
            return (
              <g key={i} className={styles.lampje} style={{ animationDelay: `${-((boog * 5 + i * 7) % 16) * 0.2}s` }}>
                <circle cx={x} cy={y} r="19" fill={`url(#kerstgloed-${kleur.slice(1)})`} />
                <circle cx={x} cy={y} r="4.2" fill={kleur} />
                <circle cx={x - 1.3} cy={y - 1.3} r="1.2" fill="#fffaf0" fillOpacity="0.9" />
              </g>
            )
          })}
        </svg>
      ))}
    </div>
  )
}
