/** Clublokaal: standaardlocatie van een kalenderactiviteit zonder ingevulde locatie. */
export const DEFAULT_LOCATION = "Café De Graanmaat"

/** Locatie zoals de kalenders hem tonen: ingevuld, anders het clublokaal. */
export const eventLocation = (event: { locatie?: string | null }) =>
  event.locatie?.trim() || DEFAULT_LOCATION
