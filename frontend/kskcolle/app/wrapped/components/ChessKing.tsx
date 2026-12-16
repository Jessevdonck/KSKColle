/* -------------------------------------------------------------------------- */
/*  Koning Niels: de presentator van de Wrapped. Een echt schaakstuk (een      */
/*  gedraaide Staunton-koning) met zijn trekken: de kop is zijn gezicht met    */
/*  lichtblond haar, het lijf is zwart gelakt zoals het clubpolo (met logo),   */
/*  de ring boven de voet is roestbruin zoals zijn short.                      */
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
  // Gedraaid schaakstuk (Staunton-koning): kruis, kroon, kop met zijn gezicht, gelakt lijf, ringen en voet.
  // Glans van links, schaduw rechts, zoals bij een stuk van de draaibank.
  const lacquer = (id: string, a: string, b: string, c: string) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="0.28" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`
  const stubble = [
    [86, 129], [92, 134], [98, 136], [104, 136], [110, 133], [115, 128], [95, 131], [106, 131], [101, 139],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.8" fill="${HAIR_DARK}" opacity="0.45"/>`)
    .join("")
  const shine = (x: number, y: number, h: number, w = 3) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#fff" opacity="0.28"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 252" width="200" height="252">
  ${animated ? `<style>.kk-blink{transform-box:fill-box;transform-origin:center;animation:kkblink 4.5s infinite}@keyframes kkblink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}</style>` : ""}
  <defs>
    ${lacquer("kk-gold", "#fff2b8", GOLD, GOLD_DARK)}
    ${lacquer("kk-black", "#5b5e66", POLO, "#050506")}
    ${lacquer("kk-rust", "#e08a62", SHORTS, "#6e2c14")}
    ${lacquer("kk-skin", "#fde6d6", SKIN, "#d79f82")}
    ${lacquer("kk-hair", HAIR_LIGHT, HAIR, HAIR_DARK)}
    <radialGradient id="kk-floor" cx="50%" cy="50%"><stop offset="0" stop-color="#000" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="246" rx="80" ry="7" fill="url(#kk-floor)"/>

  <!-- voet -->
  <path d="M30 238 Q30 230 40 228 L160 228 Q170 230 170 238 L170 241 Q170 246 160 246 L40 246 Q30 246 30 241 Z" fill="url(#kk-black)"/>
  <path d="M42 228 Q42 220 52 218 L148 218 Q158 220 158 228 Z" fill="url(#kk-black)"/>
  <ellipse cx="100" cy="228" rx="58" ry="3" fill="#000" opacity="0.35"/>
  <path d="M56 218 Q58 210 66 208 L134 208 Q142 210 144 218 Z" fill="url(#kk-rust)"/>
  ${shine(46, 231, 10, 4)}${shine(55, 220, 6)}

  <!-- lijf: zwart gelakt zoals het polo -->
  <path d="M77 134 Q86 172 66 208 L134 208 Q114 172 123 134 Z" fill="url(#kk-black)"/>
  <path d="M80 140 Q86 172 72 204" fill="none" stroke="#fff" stroke-opacity="0.22" stroke-width="3" stroke-linecap="round"/>
  ${clubLogo(104, 166)}

  <!-- kraag (polokraag) -->
  <ellipse cx="100" cy="134" rx="33" ry="7" fill="url(#kk-black)"/>
  <path d="M84 131 L100 143 L116 131" fill="none" stroke="#6b6e76" stroke-width="1.6" stroke-linejoin="round"/>
  <ellipse cx="100" cy="131" rx="27" ry="4" fill="#000" opacity="0.35"/>

  <!-- kop: oren, gezicht, haar -->
  <ellipse cx="71" cy="96" rx="6" ry="9" fill="url(#kk-skin)"/>
  <ellipse cx="129" cy="96" rx="6" ry="9" fill="url(#kk-skin)"/>
  <path d="M72 92 Q71 58 100 57 Q129 58 128 92 Q128 118 114 128 Q100 135 86 128 Q72 118 72 92 Z" fill="url(#kk-skin)"/>
  <path d="M70 88 Q66 64 80 54 L120 54 Q134 64 130 88 Q127 76 120 72 Q112 66 104 70 Q96 64 88 70 Q78 70 73 82 Z" fill="url(#kk-hair)"/>
  <g fill="none" stroke="${HAIR_DARK}" stroke-width="1.4" stroke-linecap="round" opacity="0.75">
    <path d="M78 74 Q82 64 92 60"/><path d="M90 66 Q96 60 104 60"/><path d="M106 64 Q114 60 122 64"/><path d="M116 70 Q123 70 127 78"/><path d="M76 82 Q74 74 78 68"/>
  </g>
  <path d="M70 70 Q62 60 68 50 Q72 58 78 60 Z" fill="url(#kk-hair)"/>
  <path d="M130 70 Q138 60 132 50 Q128 58 122 60 Z" fill="url(#kk-hair)"/>
  <g transform="translate(100 95) scale(0.8) translate(-100 -103)">
    ${stubble}
    ${brows(mood)}
    ${eyes(mood)}
    <circle cx="82" cy="115" r="5.5" fill="#ee9f8a" opacity="0.3"/>
    <circle cx="118" cy="115" r="5.5" fill="#ee9f8a" opacity="0.3"/>
    <path d="M100 100 q-3.5 11 0 14 q3 1.6 5.4 -0.6" fill="none" stroke="#c98a72" stroke-width="1.9" stroke-linecap="round"/>
    ${mouth(mood)}
  </g>
  <path d="M78 84 Q76 100 82 114" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round"/>

  <!-- kroon van het stuk -->
  <path d="M72 56 L66 34 Q74 40 80 36 L86 44 L93 32 L100 40 L107 32 L114 44 L120 36 Q126 40 134 34 L128 56 Z" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="1.6" stroke-linejoin="round"/>
  <ellipse cx="100" cy="56" rx="29" ry="5" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="1.6"/>
  <circle cx="88" cy="48" r="2.2" fill="#be123c"/><circle cx="100" cy="49" r="2.4" fill="#1d4ed8"/><circle cx="112" cy="48" r="2.2" fill="#be123c"/>
  <ellipse cx="100" cy="33" rx="9" ry="3" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="1.4"/>
  <circle cx="100" cy="28" r="4.5" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="1.4"/>
  <rect x="97" y="6" width="6" height="20" rx="1.5" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="1.4"/>
  <rect x="91" y="11" width="18" height="6" rx="1.5" fill="url(#kk-gold)" stroke="${GOLD_DARK}" stroke-width="1.4"/>
  ${shine(98.2, 8, 14, 1.6)}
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
