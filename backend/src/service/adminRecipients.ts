import { prisma } from './data';

export interface AdminRecipient {
  user_id: number;
  email: string | null;
  voornaam: string;
  achternaam: string;
}

/** Rollen staan als JSON-array of als JSON-string ("[\"admin\"]") in de database. */
const hasAdminRole = (roles: unknown): boolean => {
  let parsed = roles;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return false;
    }
  }
  return Array.isArray(parsed) && parsed.includes('admin');
};

/** Alle gebruikers met de admin-rol (of de oude is_admin-vlag). */
export async function getAdminRecipients(): Promise<AdminRecipient[]> {
  const users = await prisma.user.findMany({
    select: { user_id: true, email: true, voornaam: true, achternaam: true, roles: true, is_admin: true },
  });
  return users
    .filter((u) => u.is_admin === true || hasAdminRole(u.roles))
    .map(({ user_id, email, voornaam, achternaam }) => ({ user_id, email, voornaam, achternaam }));
}

/**
 * Unieke e-mailadressen van alle admins, zonder de opgegeven adressen (bv. de spelers zelf,
 * die al een eigen mail krijgen).
 */
export async function getAdminEmails(exclude: Array<string | null | undefined> = []): Promise<string[]> {
  const skip = new Set(exclude.filter(Boolean).map((e) => e!.trim().toLowerCase()));
  const emails = new Set<string>();
  for (const admin of await getAdminRecipients()) {
    const email = admin.email?.trim();
    if (email && !skip.has(email.toLowerCase())) emails.add(email);
  }
  return [...emails];
}
