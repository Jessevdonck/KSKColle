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
  /** annotaties[i] = markering van zet i (1-based ply), "" = geen. Index 0 blijft leeg. */
  annotaties: Annotatie[]
}

/** Markeringen voor een zet, met hun standaard PGN-code (NAG). */
export type Annotatie = "" | "!!" | "!" | "★" | "!?" | "?!" | "?" | "??"

/**
 * Er bestaat geen standaard PGN-code voor "beste zet"; we gebruiken een code uit het vrije
 * bereik, die andere schaakprogramma's gewoon negeren.
 */
const NAG_BESTE_ZET = 239

export const ANNOTATIES: {
  symbool: Exclude<Annotatie, "">
  nag: number
  label: string
  /** Kleur van het symbool op het bord en in de zettenlijst */
  kleur: string
}[] = [
  // Kleuren en betekenissen zoals bij chess.com
  { symbool: "!!", nag: 3, label: "Briljant", kleur: "#1baca6" },
  { symbool: "!", nag: 1, label: "Enige goede zet", kleur: "#5c8bb0" },
  { symbool: "★", nag: NAG_BESTE_ZET, label: "Beste zet", kleur: "#81b64c" },
  { symbool: "!?", nag: 5, label: "Interessant", kleur: "#c45bc0" },
  { symbool: "?!", nag: 6, label: "Dubieus", kleur: "#e6a019" },
  { symbool: "?", nag: 2, label: "Fout", kleur: "#e07b1f" },
  { symbool: "??", nag: 4, label: "Blunder", kleur: "#ca3431" },
]

export const annotatieInfo = (a: Annotatie | undefined) =>
  a ? ANNOTATIES.find((x) => x.symbool === a) : undefined

const NAG_NAAR_SYMBOOL = new Map<number, Annotatie>([
  ...ANNOTATIES.map((a): [number, Annotatie] => [a.nag, a.symbool]),
  // "Enige zet" (□, $7/$8) uit oudere notaties of andere programma's → "!"
  [7, "!"],
  [8, "!"],
])
const SUFFIX_NAAR_SYMBOOL: Record<string, Annotatie> = { "!!": "!!", "!": "!", "!?": "!?", "?!": "?!", "?": "?", "??": "??" }

/**
 * chess.js gooit markeringen (e4!, e4 $1) weg bij het inlezen. Deze functie loopt zelf
 * door de hoofdlijn van de PGN en geeft per halve zet de markering terug.
 */
function leesAnnotaties(pgn: string): Annotatie[] {
  // Headers weg; daarna de zettentekst teken per teken aflopen
  const tekst = pgn.replace(/^\s*\[[^\]]*\]\s*$/gm, "")
  const resultaat: Annotatie[] = [""]
  let ply = 0
  let diepte = 0 // binnen een variant (...)
  let i = 0
  while (i < tekst.length) {
    const c = tekst[i]
    if (c === "{") {
      const einde = tekst.indexOf("}", i)
      i = einde < 0 ? tekst.length : einde + 1
      continue
    }
    if (c === ";") {
      const einde = tekst.indexOf("\n", i)
      i = einde < 0 ? tekst.length : einde + 1
      continue
    }
    if (c === "(") { diepte++; i++; continue }
    if (c === ")") { diepte = Math.max(0, diepte - 1); i++; continue }
    if (/\s/.test(c)) { i++; continue }
    // Eén token lezen
    let j = i
    while (j < tekst.length && !/[\s{}();]/.test(tekst[j])) j++
    const token = tekst.slice(i, j)
    i = j
    if (diepte > 0) continue
    if (/^\$\d+$/.test(token)) {
      const a = NAG_NAAR_SYMBOOL.get(Number(token.slice(1)))
      if (a && ply > 0) resultaat[ply] = a
      continue
    }
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) continue
    // Zetnummer eraf ("12." of "12..." kan aan de zet vastplakken)
    const zet = token.replace(/^\d+\.+/, "")
    if (!zet) continue
    // Losse markering na een spatie ("e4 !")
    const losse = SUFFIX_NAAR_SYMBOOL[zet]
    if (losse) {
      if (ply > 0) resultaat[ply] = losse
      continue
    }
    ply++
    resultaat[ply] = ""
    const suffix = zet.match(/[!?]+$/)?.[0]
    if (suffix && SUFFIX_NAAR_SYMBOOL[suffix]) resultaat[ply] = SUFFIX_NAAR_SYMBOOL[suffix]
  }
  return resultaat
}

export const legeModel = (headers: Record<string, string> = {}): PartijModel => ({
  headers,
  startFen: START_FEN,
  zetten: [],
  comments: [""],
  annotaties: [""],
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
  // Markeringen enkel overnemen als de telling met chess.js klopt
  const gelezen = leesAnnotaties(pgn)
  const annotaties: Annotatie[] =
    gelezen.length === zetten.length + 1 ? gelezen : Array(zetten.length + 1).fill("")
  annotaties[0] = ""
  return { headers, startFen, zetten, comments, annotaties }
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
    const a = model.annotaties?.[i + 1]
    if (a === "★") tokens.push(z.san, "$" + NAG_BESTE_ZET)
    else tokens.push(a ? `${z.san}${a}` : z.san)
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
