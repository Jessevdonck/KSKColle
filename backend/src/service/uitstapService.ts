import type { Prisma } from '@prisma/client';
import { prisma } from './data';
import ServiceError from '../core/serviceError';
import handleDBError from './handleDBError';

export interface UitstapInput {
  titel: string;
  datum: Date | string;
  startuur?: string | null;
  locatie?: string | null;
  beschrijving?: string | null;
  link?: string | null;
  deadline?: Date | string | null;
}

const include = {
  deelnemers: {
    orderBy: { created_at: 'asc' as const },
    select: {
      created_at: true,
      user: { select: { user_id: true, voornaam: true, achternaam: true } },
    },
  },
};

type Row = Awaited<ReturnType<typeof findRows>>[number];
const findRows = (where: object) =>
  prisma.uitstap.findMany({ where, include, orderBy: [{ datum: 'asc' }, { uitstap_id: 'asc' }] });

/** Deelnemers plat maken: { user_id, voornaam, achternaam } in volgorde van aanmelden. */
const toDto = (u: Row) => ({
  uitstap_id: u.uitstap_id,
  titel: u.titel,
  datum: u.datum,
  startuur: u.startuur,
  locatie: u.locatie,
  beschrijving: u.beschrijving,
  link: u.link,
  deadline: u.deadline,
  deelnemers: u.deelnemers.map((d) => d.user),
});

/** Huidig moment in Belgische tijd als "YYYY-MM-DD HH:mm" (de server draait in UTC). */
const nuInBelgie = () =>
  new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Brussels', hour12: false }).slice(0, 16);

/** Datum (opgeslagen als UTC-middernacht van die dag) + uur als "YYYY-MM-DD HH:mm". */
const moment = (datum: Date, uur: string | null) => {
  const [h = '23', m = '59'] = (uur ?? '23:59').split(':');
  return `${datum.toISOString().slice(0, 10)} ${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
};

/** Voorbij zodra het startuur verstreken is (zonder startuur: na het einde van de dag). */
const isVoorbij = (u: { datum: Date; startuur: string | null }) => moment(u.datum, u.startuur) < nuInBelgie();

/** Komende uitstappen, of alle (admin). */
export const getUitstappen = async (alle = false) => {
  try {
    const gisteren = new Date(Date.now() - 864e5);
    const rows = await findRows(alle ? {} : { datum: { gte: gisteren } });
    return (alle ? rows : rows.filter((u) => !isVoorbij(u))).map(toDto);
  } catch (error) {
    throw handleDBError(error);
  }
};

const getOne = async (id: number) => {
  const row = await prisma.uitstap.findUnique({ where: { uitstap_id: id }, include });
  if (!row) throw ServiceError.notFound('Uitstap niet gevonden');
  return toDto(row);
};

const clean = (input: Partial<UitstapInput>) => {
  const opt = (v: string | null | undefined) => (v === undefined ? undefined : v && v.trim() !== '' ? v.trim() : null);
  const data = {
    titel: input.titel?.trim(),
    datum: input.datum !== undefined ? new Date(input.datum) : undefined,
    startuur: opt(input.startuur),
    locatie: opt(input.locatie),
    beschrijving: opt(input.beschrijving),
    link: opt(input.link),
    deadline: input.deadline === undefined ? undefined : input.deadline ? new Date(input.deadline) : null,
  };
  // Niet meegegeven velden weglaten (blijven ongewijzigd bij een update)
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as Prisma.UitstapUpdateInput;
};

export const createUitstap = async (input: UitstapInput) => {
  try {
    const row = await prisma.uitstap.create({ data: clean(input) as Prisma.UitstapCreateInput });
    return getOne(row.uitstap_id);
  } catch (error) {
    throw handleDBError(error);
  }
};

export const updateUitstap = async (id: number, input: Partial<UitstapInput>) => {
  try {
    await prisma.uitstap.update({ where: { uitstap_id: id }, data: clean(input) });
    return getOne(id);
  } catch (error) {
    throw handleDBError(error);
  }
};

export const deleteUitstap = async (id: number) => {
  try {
    await prisma.uitstap.delete({ where: { uitstap_id: id } });
  } catch (error) {
    throw handleDBError(error);
  }
};

/** Aanmelden kan tot en met de deadline, maar nooit meer na de start van de uitstap. */
const aanmeldenOpen = (u: { datum: Date; startuur: string | null; deadline: Date | null }) => {
  if (isVoorbij(u)) return false;
  return !u.deadline || moment(u.deadline, null) >= nuInBelgie();
};

export const deelnemen = async (id: number, userId: number) => {
  try {
    const u = await prisma.uitstap.findUnique({ where: { uitstap_id: id } });
    if (!u) throw ServiceError.notFound('Uitstap niet gevonden');
    if (!aanmeldenOpen(u)) throw ServiceError.validationFailed('Aanmelden is afgesloten');
    await prisma.uitstapDeelnemer.upsert({
      where: { uitstap_id_user_id: { uitstap_id: id, user_id: userId } },
      create: { uitstap_id: id, user_id: userId },
      update: {},
    });
    return getOne(id);
  } catch (error) {
    throw handleDBError(error);
  }
};

export const afmelden = async (id: number, userId: number) => {
  try {
    await prisma.uitstapDeelnemer.deleteMany({ where: { uitstap_id: id, user_id: userId } });
    return getOne(id);
  } catch (error) {
    throw handleDBError(error);
  }
};
