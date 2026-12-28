import { prisma } from '../data/index';

/**
 * Eenmalige correcties op de herfstcompetities, uit de Sevilla-exports. Draait bij het
 * opstarten en slaat alles over wat al goed staat, dus na de eerste keer doet dit niets meer.
 *
 * 1. Alex Van Hoey (2024-2025) en Viktor Claeys (2023-2024) ontbraken met al hun partijen.
 * 2. De eindrang van 2026-2027 werd bij het afsluiten bewaard met een foute Bhlz-W en
 *    zonder het criterium overwinningen.
 */

type OntbrekendePartij = {
  ronde: number;
  kleur: 'wit' | 'zwart';
  /** user_id; null = bye of afwezig */
  tegenstander: number | null;
  result: string;
  bord: number;
};

type OntbrekendeSpeler = {
  tournament_id: number;
  toernooi: string;
  /** null: de speler bestaat nog niet op de site */
  user_id: number | null;
  voornaam: string;
  achternaam: string;
  score: number;
  startrating: number;
  eindrating: number;
  ratingverschil: number;
  eindrang: number;
  partijen: OntbrekendePartij[];
};

export const ONTBREKENDE_SPELERS: OntbrekendeSpeler[] = [
  {
    tournament_id: 73,
    toernooi: 'Herfstcompetitie 2024-2025',
    user_id: 863,
    voornaam: 'Alex',
    achternaam: 'Van Hoey',
    score: 1,
    startrating: 1670,
    eindrating: 1574,
    ratingverschil: -96,
    eindrang: 50,
    partijen: [
      { ronde: 1, kleur: 'zwart', tegenstander: 354, result: '1-0', bord: 2 }, // Ronny Hanssen
      { ronde: 2, kleur: 'wit', tegenstander: 469, result: '1/2-1/2', bord: 19 }, // Pol Vanfleteren
      { ronde: 3, kleur: 'zwart', tegenstander: 416, result: '1-0', bord: 19 }, // Elia Smet
      { ronde: 4, kleur: 'wit', tegenstander: 422, result: '0-1', bord: 21 }, // Dirk Stynen
      { ronde: 5, kleur: 'zwart', tegenstander: 459, result: '1-0', bord: 23 }, // Wouter Van Hecke
      { ronde: 6, kleur: 'wit', tegenstander: 483, result: '0-1', bord: 25 }, // Peter Volckaert
      { ronde: 7, kleur: 'wit', tegenstander: null, result: '0.5-0', bord: 999 },
    ],
  },
  {
    tournament_id: 112,
    toernooi: 'Herfstcompetitie 2023-2024',
    user_id: null,
    voornaam: 'Viktor',
    achternaam: 'Claeys',
    score: 0.5,
    startrating: 1150,
    eindrating: 1146,
    ratingverschil: -4,
    eindrang: 55,
    partijen: [
      { ronde: 1, kleur: 'wit', tegenstander: 318, result: '0-1', bord: 24 }, // Kasper De Blieck
      { ronde: 2, kleur: 'wit', tegenstander: null, result: 'ABS-0.5', bord: 999 },
      { ronde: 3, kleur: 'wit', tegenstander: null, result: '0-0', bord: 999 },
      { ronde: 4, kleur: 'wit', tegenstander: null, result: '0-0', bord: 999 },
      { ronde: 5, kleur: 'wit', tegenstander: null, result: '0-0', bord: 999 },
      { ronde: 6, kleur: 'wit', tegenstander: null, result: '0-0', bord: 999 },
      { ronde: 7, kleur: 'wit', tegenstander: null, result: '0-0', bord: 999 },
    ],
  },
];

const RANG_TOERNOOI = { tournament_id: 103, naam: 'Herfstcompetitie 2026-2027' };

/** [user_id, foute eindrang, eindrang volgens Sevilla] */
export const EINDRANGEN: Array<[number, number, number]> = [
  [344, 19, 14],
  [347, 14, 15],
  [286, 15, 16],
  [353, 16, 17],
  [409, 17, 18],
  [395, 18, 19],
  [369, 24, 23],
  [431, 23, 24],
  [453, 28, 27],
  [363, 27, 28],
  [483, 34, 33],
  [402, 39, 34],
  [469, 33, 35],
  [308, 35, 36],
  [304, 36, 37],
  [310, 37, 38],
  [480, 38, 39],
  [476, 43, 41],
  [498, 41, 42],
  [986, 42, 43],
  [493, 50, 49],
  [496, 49, 50],
];

const winnaar = (p: OntbrekendePartij, spelerId: number): number | null => {
  // Bye of afwezig met bericht: zoals de Sevilla-import, de speler krijgt de punten
  if (p.tegenstander == null) return p.result === '0-0' ? null : spelerId;
  if (p.result === '1-0') return p.kleur === 'wit' ? spelerId : p.tegenstander;
  if (p.result === '0-1') return p.kleur === 'zwart' ? spelerId : p.tegenstander;
  return null;
};

async function zetSpelerTerug(s: OntbrekendeSpeler): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const toernooi = await tx.tournament.findUnique({
      where: { tournament_id: s.tournament_id },
      select: { naam: true, participations: { select: { user_id: true } } },
    });
    if (toernooi?.naam !== s.toernooi) return false;

    const naam = { voornaam: s.voornaam, achternaam: s.achternaam };
    const bestaand = await tx.user.findFirst({
      where: s.user_id == null ? naam : { user_id: s.user_id, ...naam },
      select: { user_id: true },
    });
    if (s.user_id != null && !bestaand) return false;
    const deelnemers = new Set(toernooi.participations.map((p) => p.user_id));
    if (bestaand && deelnemers.has(bestaand.user_id)) return false;

    const rondes = await tx.round.findMany({
      where: { tournament_id: s.tournament_id, type: 'REGULAR' },
      select: { round_id: true, ronde_nummer: true, ronde_datum: true },
      orderBy: { ronde_nummer: 'asc' },
    });
    const rondeId = new Map(rondes.map((r) => [r.ronde_nummer, r.round_id]));
    const tegenstanders = s.partijen.flatMap((p) => (p.tegenstander == null ? [] : [p.tegenstander]));
    if (!s.partijen.every((p) => rondeId.has(p.ronde)) || !tegenstanders.every((id) => deelnemers.has(id))) {
      throw new Error(`${s.toernooi}: ronde of tegenstander van ${s.voornaam} ${s.achternaam} niet gevonden`);
    }

    // Zelfde velden als een speler die de Sevilla-import aanmaakt
    const spelerId =
      bestaand?.user_id ??
      (
        await tx.user.create({
          data: {
            ...naam,
            email: null,
            tel_nummer: null,
            schaakrating_elo: s.eindrating,
            schaakrating_difference: s.ratingverschil,
            lid_sinds: rondes[0]!.ronde_datum,
            password_hash: 'imported_user',
            roles: JSON.stringify(['user']),
          },
        })
      ).user_id;

    await tx.participation.create({
      data: {
        user_id: spelerId,
        tournament_id: s.tournament_id,
        score: s.score,
        tie_break: null,
        final_rank: s.eindrang,
        sevilla_initial_rating: s.startrating,
        sevilla_final_rating: s.eindrating,
        sevilla_rating_change: s.ratingverschil,
      },
    });
    await tx.game.createMany({
      data: s.partijen.map((p) => ({
        round_id: rondeId.get(p.ronde)!,
        speler1_id: p.kleur === 'wit' ? spelerId : p.tegenstander!,
        speler2_id: p.kleur === 'wit' ? p.tegenstander : spelerId,
        winnaar_id: winnaar(p, spelerId),
        result: p.result,
        board_position: p.bord,
      })),
    });
    return true;
  });
}

async function zetEindrangenRecht(): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const huidig = await tx.participation.findMany({
      where: { tournament_id: RANG_TOERNOOI.tournament_id, tournament: { naam: RANG_TOERNOOI.naam } },
      select: { user_id: true, final_rank: true },
    });
    const rang = new Map(huidig.map((p) => [p.user_id, p.final_rank]));
    // Enkel als exact de gekende foute volgorde er nog staat: een latere aanpassing blijft behouden
    if (!EINDRANGEN.every(([id, fout]) => rang.get(id) === fout)) return false;
    for (const [user_id, , final_rank] of EINDRANGEN) {
      await tx.participation.update({
        where: { user_id_tournament_id: { user_id, tournament_id: RANG_TOERNOOI.tournament_id } },
        data: { final_rank },
      });
    }
    return true;
  }, { timeout: 20_000 });
}

export async function corrigeerHerfst(log: (bericht: string) => void): Promise<void> {
  for (const s of ONTBREKENDE_SPELERS) {
    if (await zetSpelerTerug(s)) log(`${s.voornaam} ${s.achternaam} teruggezet in ${s.toernooi}`);
  }
  if (await zetEindrangenRecht()) log(`Eindrang van ${EINDRANGEN.length} spelers aangepast in ${RANG_TOERNOOI.naam}`);
}
