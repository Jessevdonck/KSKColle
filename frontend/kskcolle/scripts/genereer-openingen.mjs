/**
 * Maakt public/openings/openings.json aan uit de openingsdatabank van Lichess
 * (https://github.com/lichess-org/chess-openings, CC0 / publiek domein).
 *
 * Gebruik: node scripts/genereer-openingen.mjs
 *
 * Resultaat: { "<stelling>": ["ECO", "Naam"], ... }, waarbij <stelling> de eerste
 * drie velden van de FEN zijn (stukken, aan zet, rokade). Op stelling i.p.v. op
 * zettenvolgorde, zodat ook zetomkeringen herkend worden.
 */
import { Chess } from "chess.js"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BRON = "https://raw.githubusercontent.com/lichess-org/chess-openings/master"
const DOEL = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "openings", "openings.json")

const sleutel = (fen) => fen.split(" ").slice(0, 3).join(" ")

const openingen = {}
for (const bestand of ["a", "b", "c", "d", "e"]) {
  const antwoord = await fetch(`${BRON}/${bestand}.tsv`)
  if (!antwoord.ok) throw new Error(`${bestand}.tsv: HTTP ${antwoord.status}`)
  const regels = (await antwoord.text()).trim().split("\n").slice(1)
  for (const regel of regels) {
    const [eco, naam, pgn] = regel.split("\t")
    const chess = new Chess()
    chess.loadPgn(pgn)
    const k = sleutel(chess.fen())
    // Bij dubbels (zelfde stelling via andere volgorde) houden we de eerste naam
    if (!(k in openingen)) openingen[k] = [eco, naam]
  }
}

mkdirSync(dirname(DOEL), { recursive: true })
writeFileSync(DOEL, JSON.stringify(openingen))
console.log(`${Object.keys(openingen).length} openingen weggeschreven naar ${DOEL}`)
