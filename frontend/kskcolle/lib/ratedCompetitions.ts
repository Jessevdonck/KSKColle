/**
 * Enkel de herfst- en lentecompetitie tellen voor de clubrating (Elio).
 * Zelfde regel als in de backend (backend/src/core/ratedCompetitions.ts).
 */
export function countsForElio(naam: string, className?: string | null): boolean {
  const n = naam.toLowerCase()
  if (n.includes("herfst")) return true
  if (n.includes("lentecompetitie") || n.includes("lente competitie")) return true
  if (n.includes("lente") && (className ?? "").trim().length > 0) return true
  return false
}

/**
 * Blitz-/snelschaakkampioenschap: telt voor de aparte blitzrating (bij het afsluiten
 * automatisch herberekend), nooit voor de Elio. Zelfde regel als in de backend.
 */
export function countsForBlitz(naam: string): boolean {
  const n = naam.toLowerCase()
  return n.includes("blitz") || n.includes("snelschaak")
}
