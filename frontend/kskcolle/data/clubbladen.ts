/**
 * Gescande clubbladen van KSK Colle (1977-2000).
 *
 * De PDF's staan in de gedeelde Google Drive-map "Clubblaadjes A4"
 * (https://drive.google.com/drive/folders/1avwbGrEWUScDN1dVZJRAz0GMhEoBJVHI).
 *
 * De lijst komt van de backend (GET /api/clubbladen), die de map via de
 * Drive-koppeling uitleest: een nieuw blad in de map verschijnt dus vanzelf.
 * Deze vaste lijst is enkel een reserve (als de backend niet bereikbaar is) en
 * vult gegevens aan die niet in de bestandsnaam staan (bv. het jaar).
 *
 * De PDF's zelf gaan via /pdf/clubbladen/[slug], dat ze vanaf Drive doorgeeft;
 * daarvoor moeten ze gedeeld zijn als "iedereen met de link".
 */

export interface Clubblad {
  slug: string
  driveId: string
  /** Bestandsnaam zonder .pdf (enkel van de backend) */
  naam?: string
  jaargang: number | null
  /** "Jaargang 18 x bis" */
  bis: boolean
  nummer: number | null
  /** Periode zoals op het blad of in de bestandsnaam, bv. "maart-april 1978" */
  periode: string | null
  jaar: number | null
  paginas?: number
  bytes?: number | null
}

export const clubbladen: Clubblad[] = [
  { slug: "clubblad-j1-nr1", driveId: "1swW0uaTZryFVjexfgAWWCk9pbsxijpBu", jaargang: 1, bis: false, nummer: 1, periode: null, jaar: 1977, paginas: 4, bytes: 1201029 },
  { slug: "clubblad-j1-nr2", driveId: "1CIDNYuitbSfupDR7OOYxdn3VLZg3v9Um", jaargang: 1, bis: false, nummer: 2, periode: null, jaar: 1977, paginas: 7, bytes: 3550135 },
  { slug: "clubblad-j1-nr3", driveId: "1cIW0X0Jnc21eOKMfaZBDr2RMPeaYC5zF", jaargang: 1, bis: false, nummer: 3, periode: "januari 1978", jaar: 1978, paginas: 6, bytes: 2103350 },
  { slug: "clubblad-j1-nr5", driveId: "1XTEuh3Xmw5qLkcA9zsf0Pyh3qPIxqikP", jaargang: 1, bis: false, nummer: 5, periode: "maart-april 1978", jaar: 1978, paginas: 5, bytes: 2193673 },
  { slug: "clubblad-j1-nr6", driveId: "1J4JUhApfy_GgkmLnvvvsPJWhUrs5MpYk", jaargang: 1, bis: false, nummer: 6, periode: "mei 1978", jaar: 1978, paginas: 8, bytes: 2416221 },
  { slug: "clubblad-j2-nr1", driveId: "1DKCRDfWZmt5M3fxAGrC0bV_pczFVMxnw", jaargang: 2, bis: false, nummer: 1, periode: "oktober 1978", jaar: 1978, paginas: 8, bytes: 4193088 },
  { slug: "clubblad-j2-nr4", driveId: "1_mni3vCA8HVsYAOuzChkVWG-vwzJmYBW", jaargang: 2, bis: false, nummer: 4, periode: "april-mei 1979", jaar: 1979, paginas: 8, bytes: 3582416 },
  { slug: "clubblad-j4-nr1", driveId: "1f-d206ESQ2q-UPhnU32RXIc72dwpUDk8", jaargang: 4, bis: false, nummer: 1, periode: "oktober-november 1980", jaar: 1980, paginas: 11, bytes: 4776236 },
  { slug: "clubblad-j4-nr4", driveId: "15vOEETd-rzwkTg-78thbmk3Z2Fr5EOVd", jaargang: 4, bis: false, nummer: 4, periode: "juni 1981", jaar: 1981, paginas: 12, bytes: 4279167 },
  { slug: "clubblad-j5-nr3", driveId: "1noSViOIwUXgXFElQrhQ0zQH-7tEJK6QN", jaargang: 5, bis: false, nummer: 3, periode: "juni 1982", jaar: 1982, paginas: 10, bytes: 4538371 },
  { slug: "clubblad-j6-nr1", driveId: "19WrwtGxa3f4MopAx3-qlhtw9vx4cfUqV", jaargang: 6, bis: false, nummer: 1, periode: "oktober 1982", jaar: 1982, paginas: 10, bytes: 4780014 },
  { slug: "clubblad-j6-nr2", driveId: "1-zVUvvnB0zyb1ygVYpeeoNHAM4-kp9KI", jaargang: 6, bis: false, nummer: 2, periode: "december 1982", jaar: 1982, paginas: 6, bytes: 2402652 },
  { slug: "clubblad-j8-nr1", driveId: "1TmfBEG_stM-LIGd3kgAiURpWe6kQPoeX", jaargang: 8, bis: false, nummer: 1, periode: "september 1984", jaar: 1984, paginas: 18, bytes: 7308909 },
  { slug: "clubblad-j8-nr2", driveId: "1NwgU2oPMQ3tPq2tAITQ8N62-tICAUW6l", jaargang: 8, bis: false, nummer: 2, periode: "december 1984", jaar: 1984, paginas: 12, bytes: 5043713 },
  { slug: "clubblad-j9-nr1", driveId: "1kg46nhnn7WDJMME2M1gf6ciqVKk4I-uz", jaargang: 9, bis: false, nummer: 1, periode: "oktober 1985", jaar: 1985, paginas: 5, bytes: 1547931 },
  { slug: "clubblad-j11-nr6", driveId: "1QoqKApo6tHx4gA-qsexXrmAPG9FtJ7N7", jaargang: 11, bis: false, nummer: 6, periode: "september 1987", jaar: 1987, paginas: 10, bytes: 3663426 },
  { slug: "clubblad-j12-nr2", driveId: "15FYOjI3D8fPz03xoQnn__K2MhH0XPZEL", jaargang: 12, bis: false, nummer: 2, periode: "maart 1988", jaar: 1988, paginas: 9, bytes: 3158391 },
  { slug: "clubblad-j12-nr4", driveId: "1Qq3YYMTj5EWaP-rVfq4RJSTBX-NIaDHD", jaargang: 12, bis: false, nummer: 4, periode: "juli-augustus 1988", jaar: 1988, paginas: 10, bytes: 4154468 },
  { slug: "clubblad-j12-nr5", driveId: "16tmvN_jPHcfdRWX4teVy3VF_B5m_HdOs", jaargang: 12, bis: false, nummer: 5, periode: "september 1988", jaar: 1988, paginas: 14, bytes: 5678164 },
  { slug: "clubblad-j13-nr2", driveId: "1LSi6yCsxsbFqfjj7WFn14r_JcugZxQF4", jaargang: 13, bis: false, nummer: 2, periode: "maart-april 1989", jaar: 1989, paginas: 12, bytes: 5445310 },
  { slug: "clubblad-j13-nr3", driveId: "1hsfoDT6niDHPZN1maMEXZyilnH0iUTNy", jaargang: 13, bis: false, nummer: 3, periode: "mei-juni 1989", jaar: 1989, paginas: 12, bytes: 4287457 },
  { slug: "clubblad-j14-nr1", driveId: "1MS2iVHZbdeK_uuS4-ZOy5A59GmfLZaL3", jaargang: 14, bis: false, nummer: 1, periode: "maart 1990", jaar: 1990, paginas: 14, bytes: 6902350 },
  { slug: "clubblad-j14-nr3", driveId: "1k0iCcWDf2hP_6nrOvge7yIKiMz_fLEQ2", jaargang: 14, bis: false, nummer: 3, periode: "september 1990", jaar: 1990, paginas: 21, bytes: 8429369 },
  { slug: "clubblad-j15-nr3", driveId: "1LdkvwHyHZhO71Fa5SBcKsR8kofTMiJeJ", jaargang: 15, bis: false, nummer: 3, periode: "november 1991", jaar: 1991, paginas: 12, bytes: 4999581 },
  { slug: "clubblad-j15-nr5", driveId: "1ll6uXat5eQhk_MRF1ZE7QB2GxcqEohc7", jaargang: 15, bis: false, nummer: 5, periode: "maart 1992", jaar: 1992, paginas: 23, bytes: 11093399 },
  { slug: "clubblad-j15-nr6", driveId: "1vd3MTEduxmEzsvuoxFTmDgdnz-LC0Td1", jaargang: 15, bis: false, nummer: 6, periode: "augustus 1992", jaar: 1992, paginas: 16, bytes: 6186548 },
  { slug: "clubblad-j16-nr2", driveId: "1ikZz4ZBm6GfAxfgI63S0Usx6NIq90nl4", jaargang: 16, bis: false, nummer: 2, periode: "februari 1993", jaar: 1993, paginas: 13, bytes: 4733121 },
  { slug: "clubblad-j16-nr3", driveId: "13DI4pm127JV01PYyO3rRzX_xaEUWBYYh", jaargang: 16, bis: false, nummer: 3, periode: "april 1993", jaar: 1993, paginas: 18, bytes: 6048118 },
  { slug: "clubblad-j16-nr5", driveId: "1F4ewYVktyvHMo4lVqPLLi_iH2RYhcG4P", jaargang: 16, bis: false, nummer: 5, periode: "september 1993", jaar: 1993, paginas: 16, bytes: 7243709 },
  { slug: "clubblad-j16-nr6", driveId: "1fwUG2KKTsea1iFE2hxn0uoWNHDLJVxFU", jaargang: 16, bis: false, nummer: 6, periode: "oktober 1993", jaar: 1993, paginas: 17, bytes: 7555109 },
  { slug: "clubblad-j16-nr7", driveId: "1haqSEiNd5YLDGJUW9sQ8e3MTuwEPsHws", jaargang: 16, bis: false, nummer: 7, periode: "december 1993", jaar: 1993, paginas: 16, bytes: 7446415 },
  { slug: "clubblad-j17-nr1", driveId: "1KjPKGBPuWd0E9hbG6XByALi0KqSSk6Kq", jaargang: 17, bis: false, nummer: 1, periode: "februari 1994", jaar: 1994, paginas: 20, bytes: 9980489 },
  { slug: "clubblad-j17-nr2", driveId: "1iaoL3FKrrMa80F_aUSeGINFTk0A0Jr0j", jaargang: 17, bis: false, nummer: 2, periode: "oktober 1994", jaar: 1994, paginas: 26, bytes: 13167421 },
  { slug: "clubblad-j17-nr3", driveId: "14CyBjHyLeRs8hKaZyFw1LbgBeb5EKYVK", jaargang: 17, bis: false, nummer: 3, periode: null, jaar: null, paginas: 20, bytes: 7927588 },
  { slug: "clubblad-j18-nr1", driveId: "16n7tnHVUp8csJuFMx8CJaV1-oVBiwkJk", jaargang: 18, bis: false, nummer: 1, periode: null, jaar: null, paginas: 17, bytes: 7719130 },
  { slug: "clubblad-j18-nr2", driveId: "1KdyDD7vRDK0J6cItp3oGxiWhiGxcjxB7", jaargang: 18, bis: false, nummer: 2, periode: null, jaar: null, paginas: 16, bytes: 7344095 },
  { slug: "clubblad-j18-nr3", driveId: "1FoWRuXjeFhR6nCc-FSlRO8hLnijq5KyQ", jaargang: 18, bis: false, nummer: 3, periode: null, jaar: null, paginas: 28, bytes: 12633991 },
  { slug: "clubblad-j18-bis-nr1", driveId: "1IWvkFbYqsj-xSvUwRsfDfPuZdFUuBacC", jaargang: 18, bis: true, nummer: 1, periode: null, jaar: null, paginas: 8, bytes: 2694339 },
  { slug: "clubblad-j18-bis-nr2", driveId: "1zPAoCHphwBSUR4kbbdYQ4nptwNZH7qww", jaargang: 18, bis: true, nummer: 2, periode: null, jaar: null, paginas: 5, bytes: 1757050 },
  { slug: "clubblad-j18-bis-nr3", driveId: "1mGZnKlif9R9YmY14ZAhFdj9Abaq2co9_", jaargang: 18, bis: true, nummer: 3, periode: null, jaar: null, paginas: 18, bytes: 7543201 },
  { slug: "clubblad-j19-nr1", driveId: "1rxDV17b-vBXVKTiP-9PPz18DzIJFBr-J", jaargang: 19, bis: false, nummer: 1, periode: null, jaar: null, paginas: 16, bytes: 7039077 },
  { slug: "clubblad-j19-nr2", driveId: "1mn0CVZWiHdB9FdXZlNiBwXeSwhrMvZDZ", jaargang: 19, bis: false, nummer: 2, periode: null, jaar: null, paginas: 28, bytes: 11969599 },
  { slug: "clubblad-j19-nr3", driveId: "1bNxwGNfhVlbYPfj_Ekytpk-OPenQpXU_", jaargang: 19, bis: false, nummer: 3, periode: null, jaar: null, paginas: 33, bytes: 13820161 },
  { slug: "clubblad-j19-nr4", driveId: "19LBiRwhz9m-W1wsOt9z1XVpYTp9Uk1L9", jaargang: 19, bis: false, nummer: 4, periode: null, jaar: null, paginas: 19, bytes: 8024686 },
  { slug: "clubblad-j19-nr5", driveId: "1WVDmsq7Mj8fsekRdyCuxUhf7wJ3qWUM4", jaargang: 19, bis: false, nummer: 5, periode: null, jaar: null, paginas: 30, bytes: 12125926 },
  { slug: "clubblad-j20-nr1", driveId: "1sJRgFDxOcC08r_mrCfxhLwlhZwSjNDtS", jaargang: 20, bis: false, nummer: 1, periode: "maart 1998", jaar: 1998, paginas: 38, bytes: 18680484 },
  { slug: "clubblad-j20-nr2", driveId: "1Ujlcog8MrIknBZRQuBTVz_byasFstkg4", jaargang: 20, bis: false, nummer: 2, periode: "juni 1998", jaar: 1998, paginas: 37, bytes: 18347248 },
  { slug: "clubblad-j20-nr3", driveId: "1UjVvZUnpOE1q9kKmeeXDITn-Wa8Z8yvL", jaargang: 20, bis: false, nummer: 3, periode: "september 1998", jaar: 1998, paginas: 30, bytes: 13735577 },
  { slug: "clubblad-j20-nr4", driveId: "161Y8dhEahL8eWHGPzr8dU1lSai1oyXY7", jaargang: 20, bis: false, nummer: 4, periode: "december 1998", jaar: 1998, paginas: 22, bytes: 10507512 },
  { slug: "clubblad-j21-nr1", driveId: "1sP-Frfa1AcYvXmFVJCKC-sP99LSVjQ6O", jaargang: 21, bis: false, nummer: 1, periode: "maart 1999", jaar: 1999, paginas: 33, bytes: 16547651 },
  { slug: "clubblad-j21-nr2", driveId: "1IPjTsrPEjy6xUKGFmEm3nRU4DW0eVC2D", jaargang: 21, bis: false, nummer: 2, periode: "juni 1999", jaar: 1999, paginas: 29, bytes: 13789020 },
  { slug: "clubblad-j21-nr3", driveId: "1wKywBd0dJXGWPxQcNLPMKPSvJJ5h1LL4", jaargang: 21, bis: false, nummer: 3, periode: "september 1999", jaar: 1999, paginas: 31, bytes: 15099691 },
  { slug: "clubblad-j21-nr4", driveId: "1ULPAoUT6CJZDUaucBLZdRp8C6E7QmGjG", jaargang: 21, bis: false, nummer: 4, periode: "vierde kwartaal 1999", jaar: 1999, paginas: 34, bytes: 18070463 },
  { slug: "clubblad-j22-nr1", driveId: "1tH5XQP9h-kiT-3iotZIj5LJLH8AzQ_5V", jaargang: 22, bis: false, nummer: 1, periode: "eerste kwartaal 2000", jaar: 2000, paginas: 39, bytes: 17695807 },
]

export function clubbladTitel(c: Clubblad): string {
  if (c.jaargang == null || c.nummer == null) return c.naam?.replace(/^clubblad\s*/i, "") || "Clubblad"
  return `Jaargang ${c.jaargang}${c.bis ? " bis" : ""}, nr. ${c.nummer}`
}

const API_URL = process.env.NEXT_PUBLIC_API_URL

/** Gegevens uit de vaste lijst aanvullen (bv. het jaar van de eerste nummers) */
function aanvullen(items: Clubblad[]): Clubblad[] {
  const vast = new Map(clubbladen.map((c) => [c.driveId, c]))
  return items.map((c) => {
    const v = vast.get(c.driveId)
    return v ? { ...c, periode: c.periode ?? v.periode, jaar: c.jaar ?? v.jaar, paginas: v.paginas } : c
  })
}

/**
 * Actuele lijst van clubbladen uit de Drive-map (via de backend).
 * Valt terug op de vaste lijst als de backend niet antwoordt.
 */
export async function laadClubbladen(init?: RequestInit & { next?: { revalidate?: number } }): Promise<Clubblad[]> {
  if (!API_URL) return clubbladen
  try {
    const res = await fetch(`${API_URL}/clubbladen`, init)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = (await res.json()) as { items?: Clubblad[] }
    if (!Array.isArray(data.items) || data.items.length === 0) throw new Error("lege lijst")
    return aanvullen(data.items)
  } catch (err) {
    console.warn("Clubbladen van de backend niet beschikbaar, vaste lijst gebruikt", err)
    return clubbladen
  }
}
