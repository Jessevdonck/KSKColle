import { fmtPoints, type Wrapped } from "@/lib/wrapped"

/** Deelbare afbeelding (1080×1350, formaat voor Instagram/WhatsApp) van de Wrapped-samenvatting. */
export async function renderShareCard(w: Wrapped, name: string): Promise<Blob> {
  const W = 1080
  const H = 1350
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  const font = (weight: number, size: number) =>
    `${weight} ${size}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`

  // Achtergrond
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, "#1e1b4b")
  bg.addColorStop(0.55, "#4c1d95")
  bg.addColorStop(1, "#be185d")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // Decoratieve schaakbordrand
  ctx.globalAlpha = 0.07
  ctx.fillStyle = "#ffffff"
  const sq = 60
  for (let y = 0; y < H; y += sq) {
    for (let x = 0; x < W; x += sq) {
      if ((x / sq + y / sq) % 2 === 0 && (y < 180 || y > H - 120)) ctx.fillRect(x, y, sq, sq)
    }
  }
  ctx.globalAlpha = 1

  const pad = 80
  ctx.fillStyle = "#f9a8d4"
  ctx.font = font(800, 34)
  ctx.fillText(`KSK COLLE WRAPPED · ${w.label}`, pad, 250)

  ctx.fillStyle = "#ffffff"
  ctx.font = font(900, 84)
  ctx.fillText(fit(ctx, name, W - pad * 2), pad, 345)

  ctx.font = font(700, 44)
  ctx.fillStyle = "#fde68a"
  ctx.fillText(fit(ctx, `${w.persona.emoji}  ${w.persona.title}`, W - pad * 2), pad, 420)

  // Statistiekentegels
  const tiles: Array<[string, string]> = [
    [String(w.totals.games), "partijen"],
    [`${Math.round(w.totals.pct)}%`, "score"],
    [`${w.totals.wins}/${w.totals.draws}/${w.totals.losses}`, "winst/remise/verlies"],
    [String(w.longestWinStreak), "zeges op rij"],
  ]
  const tileW = (W - pad * 2 - 30) / 2
  const tileH = 170
  tiles.forEach(([value, label], i) => {
    const x = pad + (i % 2) * (tileW + 30)
    const y = 480 + Math.floor(i / 2) * (tileH + 30)
    roundRect(ctx, x, y, tileW, tileH, 28)
    ctx.fillStyle = "rgba(255,255,255,0.12)"
    ctx.fill()
    ctx.fillStyle = "#ffffff"
    ctx.font = font(900, 72)
    ctx.fillText(fit(ctx, value, tileW - 60), x + 30, y + 95)
    ctx.fillStyle = "rgba(255,255,255,0.75)"
    ctx.font = font(600, 30)
    ctx.fillText(label, x + 30, y + 140)
  })

  // Lijstje hoogtepunten
  const lines: string[] = []
  if (w.bestWin) lines.push(`🗡️  Beste zege: ${w.bestWin.opponentName}${w.bestWin.opponentRating ? ` (${w.bestWin.opponentRating})` : ""}`)
  if (w.elio.delta != null && w.elio.delta !== 0) lines.push(`📈  ELIO ${w.elio.delta > 0 ? "+" : ""}${w.elio.delta} → ${w.elio.end}`)
  for (const t of w.tournaments.slice(0, 4)) {
    const medal = t.rank === 1 ? "🥇" : t.rank === 2 ? "🥈" : t.rank === 3 ? "🥉" : "♟️"
    const rank = t.rank != null ? ` · ${t.shared ? "gedeeld " : ""}${t.rank}e` : ""
    lines.push(`${medal}  ${shortName(t)}: ${fmtPoints(t.points)}/${t.games}${rank}`)
  }
  ctx.font = font(600, 36)
  ctx.fillStyle = "#ffffff"
  lines.slice(0, 6).forEach((line, i) => ctx.fillText(fit(ctx, line, W - pad * 2), pad, 930 + i * 56))

  ctx.fillStyle = "rgba(255,255,255,0.7)"
  ctx.font = font(600, 28)
  ctx.fillText("kskcolle.be/wrapped", pad, H - 50)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Afbeelding maken mislukt"))), "image/png"),
  )
}

export const shortName = (t: { name: string; className: string | null }) =>
  `${t.name.replace(/\s+\d{4}(\s*-\s*\d{4})?$/, "")}${t.className ? ` (${t.className.replace(" Klasse", "")})` : ""}`

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t}…`
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
