import { Chess } from "chess.js"

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

export interface PartijZet {
  san: string
  from: string
  to: string
  /** Stelling na deze zet */
  fen: string
  /** Was het een zet van wit? */
  wit: boolean
  /** Zetnummer (1. e4 e5 → beide 1) */
  nummer: number
}

export interface PartijModel {
  headers: Record<string, string>
  startFen: string
  zetten: PartijZet[]
  /** comments[0] = bij de beginstelling, comments[i] = na zet i (1-based ply) */
  comments: string[]
}

export const legeModel = (headers: Record<string, string> = {}): PartijModel => ({
  headers,
  startFen: START_FEN,
  zetten: [],
  comments: [""],
})

/** Stelling na `ply` halve zetten (0 = beginstelling). */
export const fenNaPly = (model: PartijModel, ply: number) =>
  ply <= 0 ? model.startFen : model.zetten[ply - 1]?.fen ?? model.startFen

const toZet = (m: { san: string; from: string; to: string; after: string; color: string; before: string }): PartijZet => ({
  san: m.san,
  from: m.from,
  to: m.to,
  fen: m.after,
  wit: m.color === "w",
  nummer: Number(m.before.split(" ")[5] ?? "1"),
})

/** Leest een PGN in. Gooit een Error met een leesbare boodschap als de PGN ongeldig is. */
export function parsePgn(pgn: string): PartijModel {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn.trim())
  } catch (e) {
    throw new Error(
      "Deze PGN kon niet gelezen worden. Controleer de zetten" +
        (e instanceof Error && e.message ? ` (${e.message})` : "") +
        ".",
    )
  }

  const headers: Record<string, string> = {}
  for (const [k, v] of Object.entries(chess.getHeaders())) {
    if (v != null && v !== "") headers[k] = String(v)
  }

  const history = chess.history({ verbose: true })
  const startFen = history[0]?.before ?? headers.FEN ?? START_FEN

  // chess.js koppelt commentaar aan een stelling (FEN). Elk commentaar maar één keer
  // toekennen, zodat het bij een herhaalde stelling niet verdubbelt.
  const perFen = new Map<string, string>()
  for (const { fen, comment } of chess.getComments()) {
    if (comment) perFen.set(fen, comment)
  }
  const neem = (fen: string) => {
    const c = perFen.get(fen) ?? ""
    perFen.delete(fen)
    return c
  }

  const zetten = history.map(toZet)
  const comments = [neem(startFen), ...zetten.map((z) => neem(z.fen))]
  return { headers, startFen, zetten, comments }
}

/** Probeert een zet vanuit `fen`; geeft de nieuwe zet terug of null als ze ongeldig is. */
export function probeerZet(fen: string, from: string, to: string, promotion = "q"): PartijZet | null {
  const chess = new Chess(fen)
  try {
    const m = chess.move({ from, to, promotion })
    return m ? toZet(m) : null
  } catch {
    return null
  }
}

const HEADER_VOLGORDE = ["Event", "Site", "Date", "Round", "White", "Black", "Result"]

/** Accolades kunnen niet in PGN-commentaar; vervang ze door haakjes. */
const veiligComment = (c: string) => c.replace(/[{}]/g, (x) => (x === "{" ? "(" : ")")).replace(/\s+/g, " ").trim()
const veiligeHeader = (v: string) => v.replace(/["\\]/g, "").replace(/\s+/g, " ").trim()

/** Normaliseer een uitslag van de site naar een PGN-resultaattoken. */
export function pgnResultaat(result: string | null | undefined): string {
  const r = (result ?? "").replace(/\s+/g, "")
  if (r.startsWith("1-0")) return "1-0"
  if (r.startsWith("0-1")) return "0-1"
  if (r.startsWith("1/2") || r.startsWith("½")) return "1/2-1/2"
  return "*"
}

/** Schrijft het model als PGN, met commentaar tussen accolades. */
export function buildPgn(model: PartijModel): string {
  const headers = { ...model.headers }
  if (model.startFen !== START_FEN) {
    headers.SetUp = "1"
    headers.FEN = model.startFen
  } else {
    delete headers.SetUp
    delete headers.FEN
  }
  const resultaat = headers.Result || "*"
  headers.Result = resultaat

  const keys = [
    ...HEADER_VOLGORDE.filter((k) => k in headers),
    ...Object.keys(headers).filter((k) => !HEADER_VOLGORDE.includes(k)),
  ]
  const headerTekst = keys.map((k) => `[${k} "${veiligeHeader(headers[k])}"]`).join("\n")

  const tokens: string[] = []
  const begin = veiligComment(model.comments[0] ?? "")
  if (begin) tokens.push(`{${begin}}`)

  model.zetten.forEach((z, i) => {
    const vorigeHadComment = i === 0 ? !!begin : !!veiligComment(model.comments[i] ?? "")
    if (z.wit) tokens.push(`${z.nummer}.`)
    else if (i === 0 || vorigeHadComment) tokens.push(`${z.nummer}...`)
    tokens.push(z.san)
    const c = veiligComment(model.comments[i + 1] ?? "")
    if (c) tokens.push(`{${c}}`)
  })
  tokens.push(resultaat)

  // Regels van max. 80 tekens
  const regels: string[] = []
  let regel = ""
  for (const t of tokens) {
    if (regel && regel.length + 1 + t.length > 80) {
      regels.push(regel)
      regel = t
    } else {
      regel = regel ? `${regel} ${t}` : t
    }
  }
  if (regel) regels.push(regel)

  return `${headerTekst}\n\n${regels.join("\n")}\n`
}
