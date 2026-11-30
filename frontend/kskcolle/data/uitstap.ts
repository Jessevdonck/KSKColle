export interface UitstapDeelnemer {
  user_id: number
  voornaam: string
  achternaam: string
}

/** Uitstap: extern toernooi of activiteit waar leden zich voor kunnen aanmelden. */
export interface Uitstap {
  uitstap_id: number
  titel: string
  datum: string
  startuur: string | null
  locatie: string | null
  beschrijving: string | null
  link: string | null
  deadline: string | null
  deelnemers: UitstapDeelnemer[]
}

/** Datum (UTC-middernacht van die dag) + uur ("HH:mm") als lokaal tijdstip. */
const moment = (datum: string, uur: string | null) => {
  const [y, mo, d] = datum.slice(0, 10).split("-").map(Number)
  const [h, m] = (uur ?? "23:59").split(":").map(Number)
  return new Date(y, mo - 1, d, h || 0, m || 0, uur ? 0 : 59)
}

/** Voorbij zodra het startuur verstreken is (zonder startuur: na het einde van de dag). */
export const isVoorbij = (u: Pick<Uitstap, "datum" | "startuur">) => moment(u.datum, u.startuur) < new Date()

/** Aanmelden kan tot en met de deadline, maar nooit meer na de start van de uitstap. */
export const aanmeldenOpen = (u: Pick<Uitstap, "datum" | "startuur" | "deadline">) =>
  !isVoorbij(u) && (!u.deadline || moment(u.deadline, null) >= new Date())
