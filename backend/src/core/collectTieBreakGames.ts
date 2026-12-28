type TieBreakGameRow = {
  p1: number;
  p2: number;
  result: string;
  isMakeup: boolean;
  gameId: number;
  hasOriginalLink: boolean;
};

function pairKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function sortTieBreakRows(a: TieBreakGameRow, b: TieBreakGameRow): number {
  if (a.isMakeup !== b.isMakeup) return a.isMakeup ? -1 : 1;
  if (a.hasOriginalLink !== b.hasOriginalLink)
    return a.hasOriginalLink ? -1 : 1;
  return b.gameId - a.gameId;
}

/**
 * Buchholz (Sevilla): elke ronde telt apart, dus ook een tweede ontmoeting van hetzelfde
 * koppel (bv. twee forfaits tegen dezelfde tegenstander). Een inhaaldag is een kopie van een
 * uitgestelde partij en telt enkel zolang de gewone ronde zelf nog geen uitslag heeft.
 */
function perRound(rows: TieBreakGameRow[], pendingRegular: Map<string, number>, regularPairs: Set<string>): TieBreakGameRow[] {
  const out = rows.filter((r) => !r.isMakeup);
  const open = new Map(pendingRegular);
  for (const r of rows.filter((r) => r.isMakeup).sort((a, b) => b.gameId - a.gameId)) {
    const k = pairKey(r.p1, r.p2);
    // Koppel zonder gewone partij (enkel op de inhaaldag ingevoerd): één keer meetellen
    const left = open.get(k) ?? (regularPairs.has(k) ? 0 : 1);
    if (left <= 0) continue;
    open.set(k, left - 1);
    out.push(r);
  }
  return out;
}

export type RawTieBreakGame = {
  game_id: number;
  original_game_id: number | null;
  speler1_id: number;
  speler2_id: number | null;
  result: string | null;
  round: { type: "REGULAR" | "MAKEUP" };
};

/**
 * Zelfde logica als frontend: dubbel round robin telt elke ontmoeting voor SB.
 */
export function collectTieBreakGamesFromRaw(
  gamesRaw: RawTieBreakGame[],
  isPlayedGame: (r: string | null) => boolean,
  countEveryPairMeeting: boolean,
  /**
   * Buchholz van Zwitserse toernooien: tel per ronde in plaats van per koppel, met de
   * uitslag van de gewone ronde (bij Sevilla-import de officiële). Zie perRound.
   */
  countPerRound = false,
): Array<{ p1: number; p2: number; result: string }> {
  const rows: TieBreakGameRow[] = [];
  const pendingRegular = new Map<string, number>();
  const regularPairs = new Set<string>();
  for (const g of gamesRaw) {
    if (g.speler2_id == null) continue;
    const isMakeup = g.round.type === "MAKEUP";
    const played = isPlayedGame(g.result);
    if (!isMakeup) {
      const k = pairKey(g.speler1_id, g.speler2_id);
      regularPairs.add(k);
      if (!played) pendingRegular.set(k, (pendingRegular.get(k) ?? 0) + 1);
    }
    if (!played) continue;
    rows.push({
      p1: g.speler1_id,
      p2: g.speler2_id,
      result: g.result!,
      isMakeup,
      gameId: g.game_id,
      hasOriginalLink: g.original_game_id != null,
    });
  }

  if (countPerRound) {
    return perRound(rows, pendingRegular, regularPairs).map(({ p1, p2, result }) => ({ p1, p2, result }));
  }

  if (!countEveryPairMeeting) {
    rows.sort(sortTieBreakRows);
    const seen = new Set<string>();
    const out: Array<{ p1: number; p2: number; result: string }> = [];
    for (const r of rows) {
      const k = pairKey(r.p1, r.p2);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ p1: r.p1, p2: r.p2, result: r.result });
    }
    return out;
  }

  const byPair = new Map<string, TieBreakGameRow[]>();
  for (const r of rows) {
    const k = pairKey(r.p1, r.p2);
    const list = byPair.get(k) ?? [];
    list.push(r);
    byPair.set(k, list);
  }

  const out: Array<{ p1: number; p2: number; result: string }> = [];
  for (const group of byPair.values()) {
    const isPostponedDuplicate =
      group.length > 1 && group.some((r) => r.isMakeup || r.hasOriginalLink);
    if (isPostponedDuplicate) {
      const sorted = [...group].sort(sortTieBreakRows);
      out.push({
        p1: sorted[0]?.p1 ?? 0,
        p2: sorted[0]?.p2 ?? 0,
        result: sorted[0]?.result ?? "",
      });
    } else {
      for (const r of group) {
        out.push({ p1: r.p1, p2: r.p2, result: r.result });
      }
    }
  }
  return out;
}
