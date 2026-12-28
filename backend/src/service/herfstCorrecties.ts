import { prisma } from '../data/index';

/**
 * Eenmalige correctie: de bewaarde eindrang van de herfst 2021-2022 (profielen, erelijst)
 * week af van de Sevilla-export. Draait bij het opstarten en verandert enkel iets als exact
 * de gekende foute rangen er nog staan, dus na de eerste keer doet dit niets meer.
 */
const TOERNOOI = { tournament_id: 110, naam: 'Herfstcompetitie 2021-2022' };

/** [user_id, foute eindrang, eindrang volgens Sevilla] */
export const EINDRANGEN: Array<[number, number, number]> = [
  [430, 3, 2], // Jasper Tondeleir
  [457, 4, 3], // Jelle Van Goethem
  [396, 2, 4], // Niels Ongena
  [481, 9, 5], // Jurgen Vertongen
  [384, 12, 6], // Arno Maeckelberghe
  [354, 5, 7], // Ronny Hanssen
  [465, 7, 8], // Frans Van Mullem
  [293, 6, 9], // Giovanni Beniers
  [347, 8, 11], // Tijs Elsen
  [344, 13, 12], // Ronny Eelen
  [863, 11, 13], // Alex Van Hoey
  [408, 19, 14], // Marc Rotthier
  [340, 16, 15], // Paul Dhaen
  [382, 22, 16], // Dirk Lutz
  [418, 35, 17], // Herwig Staes
  [310, 14, 18], // Maarten Covents
  [350, 27, 19], // Patrick Gillis
  [299, 33, 20], // Thomas Buys-Devillé
  [369, 18, 21], // Dirk Janssens
  [395, 25, 22], // Marc Ongena
  [406, 37, 23], // Géry Rotthier
  [308, 32, 24], // Gunther Coppens
  [431, 15, 25], // Jo Tondeleir
  [463, 24, 26], // Raf Van Marcke
  [480, 26, 27], // David Vertenten
  [305, 17, 28], // Willy Colman
  [304, 23, 29], // Stefan Clarys
  [468, 20, 30], // Piet Vandeveire
  [323, 34, 31], // Bart De Koker
  [426, 36, 32], // Johan Thoen
  [477, 28, 33], // Piet Vermeiren
  [351, 21, 34], // Kamiel Goeman
  [483, 40, 35], // Peter Volckaert
  [422, 39, 36], // Dirk Stynen
  [328, 29, 37], // Felix De Meyer
  [419, 31, 38], // Ryan Stockmans
  [455, 30, 39], // Ina Van Dyck
  [295, 38, 40], // Gaspard Bosteels
  [424, 43, 41], // Toon Swyzen
  [416, 41, 42], // Elia Smet
  [399, 42, 43], // Diana Opdebeeck
];

export async function corrigeerHerfst(log: (bericht: string) => void): Promise<void> {
  const aangepast = await prisma.$transaction(async (tx) => {
    const huidig = await tx.participation.findMany({
      where: { tournament_id: TOERNOOI.tournament_id, tournament: { naam: TOERNOOI.naam } },
      select: { user_id: true, final_rank: true },
    });
    const rang = new Map(huidig.map((p) => [p.user_id, p.final_rank]));
    if (!EINDRANGEN.every(([id, fout]) => rang.get(id) === fout)) return false;
    for (const [user_id, , final_rank] of EINDRANGEN) {
      await tx.participation.update({
        where: { user_id_tournament_id: { user_id, tournament_id: TOERNOOI.tournament_id } },
        data: { final_rank },
      });
    }
    return true;
  }, { timeout: 20_000 });
  if (aangepast) log(`Eindrang van ${EINDRANGEN.length} spelers aangepast in ${TOERNOOI.naam}`);
}
