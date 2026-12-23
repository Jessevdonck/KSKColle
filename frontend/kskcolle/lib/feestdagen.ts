/**
 * Kerstsfeer op de homepage: elk jaar van 23 december tot en met 1 januari (Belgische tijd).
 * Buiten die periode ziet de homepage er gewoon uit zoals altijd.
 */
export function isFeestperiode(datum: Date = new Date()): boolean {
  const delen = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", month: "2-digit", day: "2-digit" })
    .formatToParts(datum)
  const maand = Number(delen.find((d) => d.type === "month")?.value)
  const dag = Number(delen.find((d) => d.type === "day")?.value)
  return (maand === 12 && dag >= 23) || (maand === 1 && dag === 1)
}
