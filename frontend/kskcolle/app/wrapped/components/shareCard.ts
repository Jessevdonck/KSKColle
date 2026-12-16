import { fmtPoints, type Wrapped } from "@/lib/wrapped"
import { loadKingImage } from "./ChessKing"

const RESULT = { 1: "#34d399", 0.5: "#fcd34d", 0: "#fb7185" } as const
const MEDAL: Record<number, [string, string]> = {
  1: ["#fde68a", "#d97706"],
  2: ["#f1f5f9", "#94a3b8"],
  3: ["#fed7aa", "#c2410c"],
}

/** Deelbare afbeelding (1080×1350, formaat voor Instagram/WhatsApp) van de Wrapped-samenvatting. */
export async function renderShareCard(w: Wrapped, name: string): Promise<Blob> {
  const W = 1080
  const H = 1350
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  const king = await loadKingImage("proud").catch(() => null)
  const font = (weight: number, size: number) =>
    `${weight} ${size}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
  const pad = 80
  let contentBottom = 0

  // Achtergrond met verloop, zachte lichtvlekken en een schaakbordpatroon
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, "#1e1b4b")
  bg.addColorStop(0.55, "#4c1d95")
  bg.addColorStop(1, "#9d174d")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  glow(ctx, W - 80, 120, 420, "rgba(255,255,255,0.12)")
  glow(ctx, 60, H - 80, 480, "rgba(0,0,0,0.25)")
  ctx.fillStyle = "rgba(255,255,255,0.05)"
  const sq = 64
  for (let y = 0; y < H; y += sq) for (let x = 0; x < W; x += sq) if ((x / sq + y / sq) % 2 === 0) ctx.fillRect(x, y, sq, sq)

  // Inhoud apart tekenen en daarna verticaal centreren
  const bgCtx = ctx
  const content = document.createElement("canvas")
  content.width = W
  content.height = H * 2
  const c = content.getContext("2d")!
  drawContent(c)
  const top = 80
  const height = contentBottom - top
  bgCtx.drawImage(content, 0, Math.max(0, (H - 90 - height) / 2) - top)

  bgCtx.fillStyle = "rgba(255,255,255,0.65)"
  bgCtx.font = font(700, 26)
  bgCtx.fillText("kskcolle.be", pad, H - 50)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Afbeelding maken mislukt"))), "image/png"),
  )

  function drawContent(ctx: CanvasRenderingContext2D) {
  // Kop
  ctx.fillStyle = "#f9a8d4"
  ctx.font = font(800, 30)
  ctx.fillText(`KSK COLLE WRAPPED  ·  ${w.label}`, pad, 140)
  ctx.fillStyle = "#ffffff"
  ctx.font = font(900, 86)
  if (king) ctx.drawImage(king, W - pad - 175, 40, 175, 220)
  // Lange namen lopen door op een volgende regel; alles eronder schuift mee
  const headW = W - pad * 2 - (king ? 185 : 0)
  const nameLines = wrapLines(ctx, name, headW)
  nameLines.forEach((l, i) => ctx.fillText(l, pad, 235 + i * 92))
  let shift = (nameLines.length - 1) * 92
  ctx.fillStyle = "#fde68a"
  ctx.font = font(800, 42)
  const titleLines = wrapLines(ctx, w.persona.title, headW)
  titleLines.forEach((l, i) => ctx.fillText(l, pad, 300 + shift + i * 50))
  shift += (titleLines.length - 1) * 50
  ctx.save()
  ctx.translate(0, shift)

  // Vier kerncijfers
  const tiles: Array<[string, string]> = [
    [String(w.totals.games), "partijen"],
    [`${Math.round(w.totals.pct)}%`, "score"],
    [String(w.totals.wins), "zeges"],
    [String(w.longestWinStreak), "op rij"],
  ]
  const gap = 20
  const tileW = (W - pad * 2 - gap * 3) / 4
  tiles.forEach(([value, label], i) => {
    const x = pad + i * (tileW + gap)
    const y = 350
    roundRect(ctx, x, y, tileW, 150, 24)
    ctx.fillStyle = "rgba(255,255,255,0.12)"
    ctx.fill()
    ctx.fillStyle = "#ffffff"
    ctx.font = font(900, 60)
    ctx.textAlign = "center"
    ctx.fillText(fit(ctx, value, tileW - 20), x + tileW / 2, y + 85)
    ctx.fillStyle = "rgba(255,255,255,0.7)"
    ctx.font = font(700, 24)
    ctx.fillText(label.toUpperCase(), x + tileW / 2, y + 125)
    ctx.textAlign = "left"
  })

  // Eén vakje per partij
  const n = w.games.length
  const cell = n > 80 ? 22 : n > 50 ? 30 : n > 30 ? 40 : 52
  const cgap = 7
  const perRow = Math.floor((W - pad * 2 + cgap) / (cell + cgap))
  w.games.forEach((g, i) => {
    const x = pad + (i % perRow) * (cell + cgap)
    const y = 545 + Math.floor(i / perRow) * (cell + cgap)
    roundRect(ctx, x, y, cell, cell, 6)
    ctx.fillStyle = RESULT[g.score as 1 | 0.5 | 0]
    ctx.fill()
  })
  let y = 545 + Math.ceil(n / perRow) * (cell + cgap) + 40

  // Toernooien met medailles
  ctx.font = font(700, 36)
  for (const t of w.tournaments.slice(0, 5)) {
    const cy = y + 24
    if (t.rank != null) {
      const [light, dark] = MEDAL[t.rank] ?? ["rgba(255,255,255,0.3)", "rgba(255,255,255,0.12)"]
      const grad = ctx.createRadialGradient(pad + 18, cy - 8, 2, pad + 24, cy, 26)
      grad.addColorStop(0, light)
      grad.addColorStop(1, dark)
      ctx.beginPath()
      ctx.arc(pad + 24, cy, 24, 0, Math.PI * 2)
      ctx.fillStyle = grad
      ctx.fill()
      ctx.fillStyle = t.rank <= 3 ? "rgba(0,0,0,0.75)" : "#ffffff"
      ctx.font = font(900, 24)
      ctx.textAlign = "center"
      ctx.fillText(String(t.rank), pad + 24, cy + 9)
      ctx.textAlign = "left"
    } else {
      ctx.beginPath()
      ctx.arc(pad + 24, cy, 10, 0, Math.PI * 2)
      ctx.fillStyle = "rgba(255,255,255,0.5)"
      ctx.fill()
    }
    ctx.font = font(700, 36)
    ctx.fillStyle = "#ffffff"
    const tLines = wrapLines(ctx, shortName(t), 640)
    tLines.forEach((l, i) => ctx.fillText(l, pad + 70, cy + 13 + i * 44))
    ctx.fillStyle = "rgba(255,255,255,0.75)"
    ctx.textAlign = "right"
    ctx.fillText(`${fmtPoints(t.points)}/${t.games}`, W - pad, cy + 13)
    ctx.textAlign = "left"
    y += 64 + (tLines.length - 1) * 44
  }

  // Extra regels
  const extra: Array<[string, string]> = []
  if (w.bestWin) extra.push(["Beste zege", `${w.bestWin.opponentName}${w.bestWin.opponentRating ? ` (${w.bestWin.opponentRating})` : ""}`])
  if (w.elio.delta != null && w.elio.delta !== 0) extra.push(["ELIO", `${w.elio.delta > 0 ? "+" : ""}${w.elio.delta}  →  ${w.elio.end}`])
  y += 16
  for (const [label, value] of extra) {
    ctx.font = font(700, 28)
    ctx.fillStyle = "rgba(255,255,255,0.6)"
    ctx.fillText(label.toUpperCase(), pad, y + 20)
    ctx.font = font(800, 34)
    ctx.fillStyle = "#ffffff"
    ctx.textAlign = "right"
    const vLines = wrapLines(ctx, value, 640)
    vLines.forEach((l, i) => ctx.fillText(l, W - pad, y + 22 + i * 42))
    ctx.textAlign = "left"
    y += 56 + (vLines.length - 1) * 42
  }

  ctx.restore()
  contentBottom = y + shift
  }
}

export const shortName = (t: { name: string; className: string | null }) =>
  `${t.name.replace(/\s+\d{4}(\s*-\s*\d{4})?$/, "")}${t.className ? ` (${t.className.replace(" Klasse", "")})` : ""}`

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, "rgba(0,0,0,0)")
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t}…`
}

/** Breekt tekst op woordgrenzen af zodat elke regel binnen `max` past; een te lang woord wordt zelf gesplitst. */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const fits = (t: string) => ctx.measureText(t).width <= max
  const lines: string[] = []
  let cur = ""
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const cand = cur ? `${cur} ${word}` : word
    if (fits(cand)) {
      cur = cand
      continue
    }
    if (cur) lines.push(cur)
    cur = word
    while (!fits(cur) && cur.length > 1) {
      let n = cur.length - 1
      while (n > 1 && !fits(`${cur.slice(0, n)}-`)) n--
      lines.push(`${cur.slice(0, n)}-`)
      cur = cur.slice(n)
    }
  }
  if (cur || !lines.length) lines.push(cur)
  return lines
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
