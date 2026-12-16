/* -------------------------------------------------------------------------- */
/*  Voorzitter Niels: de presentator van de Wrapped. Een figuurtje (kroon met */
/*  kruis, voet van een schaakstuk) met rommelig blond haar, blauwe ogen,     */
/*  stoppels, een knipoog en een gestreepte trui.                             */
/*                                                                            */
/*  Opgebouwd als SVG-tekst, zodat dezelfde tekening ook op de deelbare        */
/*  afbeelding (canvas) kan.                                                  */
/* -------------------------------------------------------------------------- */

export type Mood = "wink" | "smile" | "wow" | "proud"

export const KING_NAME = "Voorzitter Niels"

const SKIN = "#f3c9ae"
const SKIN_SHADE = "#e3ad92"
const HAIR = "#a8834f"
const HAIR_DARK = "#8a6a3c"
const GOLD = "#f6c744"
const GOLD_DARK = "#c98d12"
const STRIPE = "#7a2236"
const LINE = "#5a3a2a"

function eyes(mood: Mood) {
  const open = (cx: number, big = false) => `
    <g class="kk-blink">
      <ellipse cx="${cx}" cy="99" rx="6.5" ry="${big ? 6 : 4.8}" fill="#fff"/>
      <circle cx="${cx + 0.5}" cy="99.5" r="${big ? 3.8 : 3.4}" fill="#5f8bb8"/>
      <circle cx="${cx + 0.5}" cy="99.5" r="1.7" fill="#1f2937"/>
      <circle cx="${cx + 1.8}" cy="98" r="1" fill="#fff"/>
    </g>`
  const happy = (cx: number) => `<path d="M${cx - 7} 101 q7 -7 14 0" fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"/>`
  const wink = (cx: number) => `<path d="M${cx - 7} 100 q7 4 14 -1" fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"/>`
  switch (mood) {
    case "wink":
      return open(88) + wink(113)
    case "smile":
      return open(88) + open(112)
    case "wow":
      return open(88, true) + open(112, true)
    case "proud":
      return happy(88) + happy(112)
  }
}

function brows(mood: Mood) {
  const lift = mood === "wow" ? -5 : 0
  const right = mood === "wink" ? 2 : lift
  return `
    <path d="M80 ${88 + lift} q8 -5 15 -1" fill="none" stroke="${HAIR_DARK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M105 ${87 + right} q8 -4 15 1" fill="none" stroke="${HAIR_DARK}" stroke-width="3" stroke-linecap="round"/>`
}

function mouth(mood: Mood) {
  switch (mood) {
    case "wink":
      return `<path d="M90 121 q11 6 21 -3" fill="none" stroke="#a24a3c" stroke-width="2.6" stroke-linecap="round"/>`
    case "smile":
      return `<path d="M88 119 q12 9 24 0" fill="none" stroke="#a24a3c" stroke-width="2.6" stroke-linecap="round"/>`
    case "wow":
      return `<ellipse cx="100" cy="123" rx="5" ry="6.5" fill="#7a2e2e"/><ellipse cx="100" cy="126" rx="3" ry="2.4" fill="#e07a7a"/>`
    case "proud":
      return `<path d="M87 117 q13 13 26 0 z" fill="#fff" stroke="#a24a3c" stroke-width="2.4" stroke-linejoin="round"/>`
  }
}

/** Volledige SVG als tekst. `animated` voegt knipperen toe (niet voor canvas). */
export function kingSvg(mood: Mood = "wink", animated = true): string {
  const stripes = Array.from({ length: 8 }, (_, i) => 158 + i * 9)
    .map((y) => `<line x1="40" y1="${y}" x2="160" y2="${y}" stroke="${STRIPE}" stroke-width="3.6"/>`)
    .join("")
  const stubble = [
    [84, 126], [90, 131], [97, 133], [104, 133], [111, 130], [117, 125], [80, 119], [121, 118], [94, 128], [107, 128],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.9" fill="${HAIR_DARK}" opacity="0.55"/>`)
    .join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 252" width="200" height="252">
  ${animated ? `<style>.kk-blink{transform-box:fill-box;transform-origin:center;animation:kkblink 4.5s infinite}@keyframes kkblink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}</style>` : ""}
  <defs>
    <clipPath id="kk-body"><path d="M70 150 Q100 141 130 150 L150 222 Q100 230 50 222 Z"/></clipPath>
    <linearGradient id="kk-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>
    <linearGradient id="kk-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c2a43"/><stop offset="1" stop-color="#3f1222"/></linearGradient>
  </defs>
  <ellipse cx="100" cy="247" rx="70" ry="5" fill="#000" opacity="0.2"/>
  <rect x="30" y="230" width="140" height="17" rx="8.5" fill="url(#kk-base)"/>
  <rect x="44" y="219" width="112" height="15" rx="6" fill="#6b2238"/>
  <path d="M70 150 Q100 141 130 150 L150 222 Q100 230 50 222 Z" fill="#fbf7f1"/>
  <g clip-path="url(#kk-body)">${stripes}</g>
  <path d="M70 150 Q100 141 130 150 L150 222 Q100 230 50 222 Z" fill="none" stroke="#00000022" stroke-width="2"/>
  <rect x="89" y="128" width="22" height="22" rx="6" fill="${SKIN_SHADE}"/>
  <path d="M82 147 Q100 162 118 147" fill="none" stroke="#e9e2d6" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="67" cy="104" rx="6" ry="9" fill="${SKIN_SHADE}"/>
  <ellipse cx="133" cy="104" rx="6" ry="9" fill="${SKIN_SHADE}"/>
  <path d="M65 96 Q63 56 100 55 Q138 56 135 96 Q131 80 118 78 Q106 70 96 77 Q82 71 70 86 Z" fill="${HAIR}"/>
  <ellipse cx="100" cy="102" rx="33" ry="38" fill="${SKIN}"/>
  <ellipse cx="100" cy="124" rx="24" ry="12" fill="${HAIR_DARK}" opacity="0.12"/>
  ${stubble}
  <path d="M67 98 Q61 84 68 72 Q70 84 74 88 Z" fill="${HAIR}"/>
  <path d="M133 98 Q140 83 131 70 Q130 84 126 88 Z" fill="${HAIR}"/>
  <path d="M68 74 Q58 60 64 48 Q68 58 76 62 Z" fill="${HAIR}"/>
  <path d="M132 74 Q144 62 139 47 Q134 58 125 62 Z" fill="${HAIR}"/>
  <path d="M62 92 Q52 86 56 74 Q60 82 68 84 Z" fill="${HAIR_DARK}"/>
  <path d="M138 92 Q149 86 144 73 Q140 82 132 84 Z" fill="${HAIR_DARK}"/>
  <path d="M70 66 L71 45 L83 56 L91 41 L100 29 L109 41 L117 56 L129 45 L130 66 Z" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="2" stroke-linejoin="round"/>
  <rect x="68" y="60" width="64" height="10" rx="4" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2"/>
  <circle cx="85" cy="65" r="2.6" fill="#be123c"/><circle cx="100" cy="65" r="2.6" fill="#1d4ed8"/><circle cx="115" cy="65" r="2.6" fill="#be123c"/>
  <rect x="97.5" y="11" width="5" height="20" rx="1.5" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="1.6"/>
  <rect x="91.5" y="16" width="17" height="5" rx="1.5" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="1.6"/>
  <path d="M74 70 q8 4 12 14 q-2 -9 6 -12 q2 8 8 10 q0 -8 8 -11 q4 8 10 9 q-1 -6 4 -10 q6 4 6 12 l2 -8 q-1 -4 -4 -6 Z" fill="${HAIR}"/>
  <path d="M86 72 q3 9 -3 15" fill="none" stroke="${HAIR_DARK}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
  <path d="M110 72 q-1 8 5 13" fill="none" stroke="${HAIR_DARK}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
  ${brows(mood)}
  ${eyes(mood)}
  <circle cx="80" cy="113" r="6" fill="#ee9f8a" opacity="0.35"/>
  <circle cx="120" cy="113" r="6" fill="#ee9f8a" opacity="0.35"/>
  <ellipse cx="101" cy="110" rx="4.2" ry="3.2" fill="#e8a48e" opacity="0.55"/>
  <path d="M100 99 q-4 10 0 13 q3 1.5 5.5 -1" fill="none" stroke="#c98a72" stroke-width="2" stroke-linecap="round"/>
  ${mouth(mood)}
</svg>`
}

/** Voorzitter Niels als React-element (SVG inline, knippert). */
export default function ChessKing({ mood = "wink", className = "" }: { mood?: Mood; className?: string }) {
  return <div className={className} aria-label={KING_NAME} role="img" dangerouslySetInnerHTML={{ __html: kingSvg(mood) }} />
}

/** Laadt Voorzitter Niels als afbeelding voor op een canvas. */
export function loadKingImage(mood: Mood = "wink"): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(kingSvg(mood, false))}`
  })
}
