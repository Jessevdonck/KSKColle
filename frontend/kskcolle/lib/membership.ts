import type { User } from "@/data/types"

type DateLike = Date | string | null | undefined

type MembershipFields = Pick<User, "is_youth" | "lidgeld_betaald" | "jeugdlidgeld_betaald"> & {
  lidgeld_periode_eind?: DateLike
  jeugdlidgeld_periode_eind?: DateLike
}

/** Einddatum ligt vandaag of later. */
export const isPeriodValid = (end: Date | string | null | undefined) => {
  if (!end) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const d = new Date(end)
  d.setHours(0, 0, 0, 0)
  return d >= today
}

/**
 * Lid = lidgeld in orde. Volwassenen: geldig lidgeld.
 * Jeugdleden: geldig jeugdlidgeld, of geldig gewoon lidgeld (sommigen betalen dat ook).
 */
export const isMember = (u: MembershipFields) =>
  u.is_youth
    ? (u.jeugdlidgeld_betaald === true && isPeriodValid(u.jeugdlidgeld_periode_eind)) ||
      (u.lidgeld_betaald === true && isPeriodValid(u.lidgeld_periode_eind))
    : u.lidgeld_betaald === true && isPeriodValid(u.lidgeld_periode_eind)
