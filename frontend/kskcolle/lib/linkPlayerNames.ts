import { profileUrl, type ProfileName } from "./profileLinks"

/** Elementen waarbinnen we geen namen omzetten naar links */
const SKIP_TAGS = new Set(["A", "CODE", "PRE", "SCRIPT", "STYLE", "TEXTAREA", "BUTTON"])

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * Zet volledige spelersnamen ("Voornaam Achternaam") in artikel-HTML om naar een link
 * naar hun profiel. Enkel tekst buiten bestaande links/code wordt aangepast; hoofdletters
 * maken niet uit, de naam moet wel als los woord voorkomen (niet midden in een ander woord).
 * Langere namen gaan voor, zodat "Jan Van Der Stricht" niet als "Jan Van" gelinkt wordt.
 */
export function linkPlayerNames(html: string, names: ProfileName[]): string {
  if (!html || names.length === 0 || typeof DOMParser === "undefined") return html

  const byLower = new Map<string, ProfileName>()
  for (const p of names) {
    if (!p?.voornaam?.trim() || !p?.achternaam?.trim()) continue
    const full = `${p.voornaam.trim()} ${p.achternaam.trim()}`.replace(/\s+/g, " ")
    const key = full.toLowerCase()
    if (!byLower.has(key)) byLower.set(key, p)
  }
  if (byLower.size === 0) return html

  const alternatives = [...byLower.keys()]
    .sort((a, b) => b.length - a.length)
    .map((n) => n.split(" ").map(escapeRegex).join("\\s+"))
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join("|")})(?![\\p{L}\\p{N}])`, "giu")

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html")
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    let el = n.parentElement
    let skip = false
    while (el && el !== doc.body) {
      if (SKIP_TAGS.has(el.tagName)) {
        skip = true
        break
      }
      el = el.parentElement
    }
    if (!skip && n.nodeValue && pattern.test(n.nodeValue)) textNodes.push(n as Text)
    pattern.lastIndex = 0
  }

  for (const node of textNodes) {
    const text = node.nodeValue ?? ""
    const frag = doc.createDocumentFragment()
    let last = 0
    pattern.lastIndex = 0
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
      const profile = byLower.get(m[0].replace(/\s+/g, " ").toLowerCase())
      if (!profile) continue
      if (m.index > last) frag.appendChild(doc.createTextNode(text.slice(last, m.index)))
      const a = doc.createElement("a")
      a.setAttribute("href", profileUrl(profile.voornaam, profile.achternaam))
      a.className = "player-link"
      a.textContent = m[0]
      frag.appendChild(a)
      last = m.index + m[0].length
    }
    if (last === 0) continue
    if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)))
    node.parentNode?.replaceChild(frag, node)
  }

  return doc.body.innerHTML
}
