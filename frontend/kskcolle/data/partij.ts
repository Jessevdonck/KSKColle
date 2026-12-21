export interface PartijSpeler {
  user_id: number
  naam: string | null
}

interface PartijBasis {
  game_id: number
  result: string | null
  datum: string
  wit: PartijSpeler
  zwart: PartijSpeler | null
  toernooi: { tournament_id: number; naam: string; class_name: string | null }
  ronde: { nummer: number; type: "REGULAR" | "MAKEUP"; label: string | null }
  updated_at: string | null
}

/** Rij in "mijn partijen" (zonder de notatie zelf). */
export interface PartijOverzicht extends PartijBasis {
  heeft_notatie: boolean
}

/** Eén partij met notatie; enkel zichtbaar voor de twee spelers. */
export interface PartijDetail extends PartijBasis {
  pgn: string | null
  updated_by: PartijSpeler | null
}

/** Partij voor de openingsverkenner: met notatie, zonder bewerkinfo. */
export interface VerkennerPartij extends Omit<PartijBasis, "updated_at"> {
  pgn: string
}

/** Masterpartijen in een stelling (via de Lichess-openingsdatabank). */
export interface MasterStatistiek {
  totaal: { wit: number; remise: number; zwart: number }
  zetten: { san: string; wit: number; remise: number; zwart: number; gemiddeldeRating: number | null }[]
  partijen: {
    id: string
    url: string
    winnaar: "wit" | "zwart" | null
    wit: { name: string; rating: number }
    zwart: { name: string; rating: number }
    jaar: number
  }[]
}

export const rondeLabel = (r: PartijBasis["ronde"]) =>
  r.type === "MAKEUP" ? r.label || `Inhaaldag ${r.nummer}` : `Ronde ${r.nummer}`
