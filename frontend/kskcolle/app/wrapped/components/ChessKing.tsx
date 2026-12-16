/* -------------------------------------------------------------------------- */
/*  Koning Niels: de presentator van de Wrapped. Een schaakkoning (kroon met  */
/*  kruis, voet van een schaakstuk) met een lang smal gezicht, lichtblond     */
/*  rommelig haar dat omhoog staat, blauwe ogen, lichte stoppels, het zwarte  */
/*  clubpolo met het witte KSK Colle-logo en een roestbruine short.           */
/*                                                                            */
/*  Opgebouwd als SVG-tekst, zodat dezelfde tekening ook op de deelbare        */
/*  afbeelding (canvas) kan.                                                  */
/* -------------------------------------------------------------------------- */

export type Mood = "wink" | "smile" | "wow" | "proud"

export const KING_NAME = "Koning Niels"

const SKIN = "#f4cdb4"
const SKIN_SHADE = "#e4b095"
const HAIR = "#dcb978"
const HAIR_LIGHT = "#ecd29a"
const HAIR_DARK = "#b8914f"
const BROW = "#c39a5c"
const GOLD = "#f6c744"
const GOLD_DARK = "#c98d12"
const POLO = "#1c1d21"
const POLO_EDGE = "#34363c"
const SHORTS = "#b4532f"
const LINE = "#5a3a2a"
const LIP = "#b5534a"

function eyes(mood: Mood) {
  const open = (cx: number, big = false) => `
    <g class="kk-blink">
      <ellipse cx="${cx}" cy="100" rx="5.6" ry="${big ? 5.6 : 4.2}" fill="#fff"/>
      <circle cx="${cx + 0.4}" cy="100.4" r="${big ? 3.4 : 3}" fill="#6f93b8"/>
      <circle cx="${cx + 0.4}" cy="100.4" r="1.5" fill="#1f2937"/>
      <circle cx="${cx + 1.6}" cy="99.1" r="0.9" fill="#fff"/>
    </g>`
  const happy = (cx: number) => `<path d="M${cx - 6} 102 q6 -6 12 0" fill="none" stroke="${LINE}" stroke-width="2.4" stroke-linecap="round"/>`
  const wink = (cx: number) => `<path d="M${cx - 6} 101 q6 3.5 12 -1" fill="none" stroke="${LINE}" stroke-width="2.4" stroke-linecap="round"/>`
  switch (mood) {
    case "wink":
      return open(89) + wink(111)
    case "smile":
      return open(89) + open(111)
    case "wow":
      return open(89, true) + open(111, true)
    case "proud":
      return happy(89) + happy(111)
  }
}

function brows(mood: Mood) {
  const lift = mood === "wow" ? -4 : mood === "proud" ? -1 : 0
  const right = mood === "wink" ? 2 : lift
  return `
    <path d="M82 ${91 + lift} q7 -4 13 -1" fill="none" stroke="${BROW}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M105 ${90 + right} q7 -3 13 1" fill="none" stroke="${BROW}" stroke-width="2.4" stroke-linecap="round"/>`
}

function mouth(mood: Mood) {
  // Brede, vriendelijke lach met tanden zoals op de foto's
  const grin = (w: number, h: number) =>
    `<path d="M${100 - w} 121 q${w} ${h + 4} ${w * 2} 0 q-${w} -2 -${w * 2} 0 z" fill="#7a2e2e" stroke="${LIP}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="M${100 - w + 2} 121.6 q${w - 2} 4 ${(w - 2) * 2} 0 q-${w - 2} -1.4 -${(w - 2) * 2} 0 z" fill="#fff"/>`
  switch (mood) {
    case "wink":
      return `<path d="M89 123 q12 7 23 -3" fill="none" stroke="${LIP}" stroke-width="2.4" stroke-linecap="round"/>`
    case "smile":
      return grin(12, 9)
    case "wow":
      return `<ellipse cx="100" cy="126" rx="4.6" ry="6" fill="#7a2e2e"/><ellipse cx="100" cy="128.6" rx="2.8" ry="2.2" fill="#e07a7a"/>`
    case "proud":
      return grin(13, 11)
  }
}

/** Vereenvoudigd clublogo: hand boven een schaakbord in ruitvorm, in het wit. */
function clubLogo(x: number, y: number) {
  const cells: string[] = []
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++)
      if ((r + c) % 2 === 0) cells.push(`<rect x="${c * 3}" y="${r * 3}" width="3" height="3"/>`)
  return `<g transform="translate(${x} ${y})" fill="#f5f5f5">
    <g transform="translate(0 9) rotate(-45) scale(0.95)">${cells.join("")}<rect x="0" y="0" width="12" height="12" fill="none" stroke="#f5f5f5" stroke-width="0.6"/></g>
    <rect x="7.4" y="1" width="1.6" height="6" rx="0.8"/>
    <path d="M5 1.5 q3 -3 7 -1 l2 -0.5 q-1 2 -3 2.4 q-3 1 -6 -0.9 z"/>
    <text x="8.5" y="25" font-family="Arial, sans-serif" font-size="3.2" font-weight="700" text-anchor="middle">KSK COLLE</text>
  </g>`
}

/** Volledige SVG als tekst. `animated` voegt knipperen toe (niet voor canvas). */
export function kingSvg(mood: Mood = "wink", animated = true): string {
  const stubble = [
    [86, 129], [92, 134], [98, 136], [104, 136], [110, 133], [115, 128], [83, 121], [118, 120], [95, 131], [106, 131], [101, 139],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.85" fill="${HAIR_DARK}" opacity="0.5"/>`)
    .join("")
  const face = "M71 98 Q70 60 100 59 Q130 60 129 98 Q129 129 113 142 Q100 150 87 142 Q71 129 71 98 Z"
  const torso = "M72 160 Q100 152 128 160 L141 206 L59 206 Z"
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 252" width="200" height="252">
  ${animated ? `<style>.kk-blink{transform-box:fill-box;transform-origin:center;animation:kkblink 4.5s infinite}@keyframes kkblink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}</style>` : ""}
  <defs>
    <linearGradient id="kk-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>
    <linearGradient id="kk-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3428"/><stop offset="1" stop-color="#22160f"/></linearGradient>
    <linearGradient id="kk-polo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2c31"/><stop offset="0.5" stop-color="${POLO}"/><stop offset="1" stop-color="#121316"/></linearGradient>
  </defs>
  <ellipse cx="100" cy="247" rx="68" ry="5" fill="#000" opacity="0.22"/>
  <rect x="32" y="230" width="136" height="17" rx="8.5" fill="url(#kk-base)"/>
  <rect x="46" y="219" width="108" height="15" rx="6" fill="#3a281e"/>
  <path d="M59 204 L141 204 L148 222 Q100 229 52 222 Z" fill="${SHORTS}"/>
  <path d="M100 206 L100 224" stroke="#8f3f22" stroke-width="2"/>
  <path d="${torso}" fill="url(#kk-polo)"/>
  <path d="M59 206 L141 206" stroke="#0b0b0d" stroke-width="3"/>
  <rect x="91" y="130" width="18" height="28" rx="6" fill="${SKIN_SHADE}"/>
  <path d="M84 156 L100 170 L116 156 L112 150 L100 162 L88 150 Z" fill="${POLO}" stroke="${POLO_EDGE}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M100 162 L100 182" stroke="${POLO_EDGE}" stroke-width="1.6"/>
  <circle cx="100" cy="171" r="1.4" fill="${POLO_EDGE}"/><circle cx="100" cy="178" r="1.4" fill="${POLO_EDGE}"/>
  ${clubLogo(110, 170)}
  <ellipse cx="69" cy="103" rx="7" ry="10.5" fill="${SKIN_SHADE}"/>
  <ellipse cx="131" cy="103" rx="7" ry="10.5" fill="${SKIN_SHADE}"/>
  <ellipse cx="69.5" cy="103" rx="3" ry="6" fill="#d9967c" opacity="0.6"/>
  <ellipse cx="130.5" cy="103" rx="3" ry="6" fill="#d9967c" opacity="0.6"/>
  <path d="${face}" fill="${SKIN}"/>
  <path d="M74 112 Q78 136 100 146 Q84 140 76 126 Z" fill="${SKIN_SHADE}" opacity="0.45"/>
  ${stubble}
  <path d="M70 92 Q64 70 76 58 Q74 70 80 74 Z" fill="${HAIR}"/>
  <path d="M130 92 Q137 70 124 57 Q126 70 120 74 Z" fill="${HAIR}"/>
  <path d="M66 72 Q60 56 70 46 Q72 58 79 62 Z" fill="${HAIR_LIGHT}"/>
  <path d="M134 72 Q141 56 131 45 Q129 58 122 62 Z" fill="${HAIR_LIGHT}"/>
  <path d="M72 66 Q80 64 86 74 Q88 64 96 70 Q99 62 106 70 Q110 63 116 72 Q120 65 128 66 Q130 77 126 85 Q120 77 114 80 Q108 73 101 79 Q94 73 88 81 Q82 75 74 85 Q70 77 72 66 Z" fill="${HAIR}"/>
  <path d="M84 77 Q88 71 94 73" fill="none" stroke="${HAIR_LIGHT}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M105 75 Q110 70 117 74" fill="none" stroke="${HAIR_LIGHT}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M90 74 Q93 80 89 85" fill="none" stroke="${HAIR_DARK}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
  <path d="M111 73 Q110 79 114 83" fill="none" stroke="${HAIR_DARK}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
  <path d="M72 66 L73 47 L84 57 L92 43 L100 31 L108 43 L116 57 L127 47 L128 66 Z" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="2" stroke-linejoin="round"/>
  <rect x="70" y="60" width="60" height="10" rx="4" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2"/>
  <circle cx="86" cy="65" r="2.5" fill="#be123c"/><circle cx="100" cy="65" r="2.5" fill="#1d4ed8"/><circle cx="114" cy="65" r="2.5" fill="#be123c"/>
  <rect x="97.5" y="13" width="5" height="20" rx="1.5" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="1.6"/>
  <rect x="91.5" y="18" width="17" height="5" rx="1.5" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="1.6"/>
  ${brows(mood)}
  ${eyes(mood)}
  <circle cx="82" cy="115" r="5.5" fill="#ee9f8a" opacity="0.3"/>
  <circle cx="118" cy="115" r="5.5" fill="#ee9f8a" opacity="0.3"/>
  <path d="M100 100 q-3.5 11 0 14 q3 1.6 5.4 -0.6" fill="none" stroke="#c98a72" stroke-width="1.9" stroke-linecap="round"/>
  ${mouth(mood)}
</svg>`
}

/** De koning als React-element (SVG inline, knippert). */
export default function ChessKing({ mood = "wink", className = "" }: { mood?: Mood; className?: string }) {
  return <div className={className} aria-label={KING_NAME} role="img" dangerouslySetInnerHTML={{ __html: kingSvg(mood) }} />
}

/** Laadt de koning als afbeelding voor op een canvas. */
export function loadKingImage(mood: Mood = "wink"): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(kingSvg(mood, false))}`
  })
}
