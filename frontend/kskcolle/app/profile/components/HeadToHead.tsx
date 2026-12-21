"use client";

import { useMemo, useState } from "react";
import { Swords } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { GameWithRoundAndTournament } from "@/data/types";
import { GameCard } from "./GameCard";
import {
  KIND_ORDER,
  RatingKindToggle,
  ScrollList,
  formatScore,
  ratingKindOf,
  scoreFor,
  type RatingKind,
} from "./RatingKind";

type Opponent = {
  id: number;
  name: string;
  games: GameWithRoundAndTournament[];
};

/**
 * Onderlinge resultaten van de profielspeler tegen een gekozen tegenstander, apart voor
 * gewone partijen (Elio, zomer inbegrepen) en blitz (Blitz-Elio).
 */
export default function HeadToHead({
  games,
  playerId,
  wide = false,
  fill = false,
}: {
  games: GameWithRoundAndTournament[];
  playerId: number;
  /** Brede kaart: op desktop keuze en cijfers links, de partijen rechts ernaast */
  wide?: boolean;
  /** Desktop: de volledige hoogte van de ouder vullen; de partijenlijst scrolt erbinnen */
  fill?: boolean;
}) {
  // Tegenstanders per soort partij
  const byKind = useMemo(() => {
    const maps: Record<RatingKind, Map<number, Opponent>> = {
      elio: new Map(),
      blitz: new Map(),
      jeugd: new Map(),
    };
    for (const game of games) {
      if (game.speler2_id == null || scoreFor(game, playerId) === null)
        continue;
      const isWhite = game.speler1_id === playerId;
      const id = isWhite ? game.speler2_id : game.speler1_id;
      const name =
        (isWhite ? game.speler2_naam : game.speler1_naam) ?? "Onbekend";
      const map = maps[ratingKindOf(game)];
      const entry = map.get(id) ?? { id, name, games: [] };
      entry.games.push(game);
      map.set(id, entry);
    }
    // Vaakst gespeelde tegenstanders eerst, dan alfabetisch
    const sorted = (m: Map<number, Opponent>) =>
      [...m.values()].sort(
        (a, b) =>
          b.games.length - a.games.length || a.name.localeCompare(b.name, "nl"),
      );
    return {
      elio: sorted(maps.elio),
      blitz: sorted(maps.blitz),
      jeugd: sorted(maps.jeugd),
    };
  }, [games, playerId]);

  const available = KIND_ORDER.filter(
    (k) => byKind[k].length > 0,
  );
  const [kindChoice, setKind] = useState<RatingKind>("elio");
  const kind = available.includes(kindChoice) ? kindChoice : available[0];
  const opponents = kind ? byKind[kind] : [];

  const [selectedId, setSelectedId] = useState<string>("");
  const selected =
    opponents.find((o) => String(o.id) === selectedId) ?? opponents[0];

  const summary = useMemo(() => {
    if (!selected) return null;
    let wins = 0,
      draws = 0,
      losses = 0;
    for (const game of selected.games) {
      const s = scoreFor(game, playerId);
      if (s === 1) wins++;
      else if (s === 0.5) draws++;
      else if (s === 0) losses++;
    }
    const sortedGames = [...selected.games].sort(
      (a, b) =>
        new Date(b.round?.ronde_datum ?? 0).getTime() -
        new Date(a.round?.ronde_datum ?? 0).getTime(),
    );
    return {
      wins,
      draws,
      losses,
      score: wins + draws / 2,
      total: wins + draws + losses,
      sortedGames,
    };
  }, [selected, playerId]);

  if (!kind || !selected || !summary) return null;

  return (
    <Card
      className={`w-full border border-border/50 ${fill ? "lg:flex lg:h-full lg:flex-col" : ""}`}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-4 py-3">
        <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
          <Swords className="h-4 w-4 text-mainAccent" />
          Onderlinge resultaten
        </CardTitle>
        <RatingKindToggle
          value={kind}
          onChange={setKind}
          available={available}
        />
      </CardHeader>
      <CardContent
        className={`px-4 pb-4 pt-0 ${wide ? "flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:items-start lg:gap-4" : "space-y-3"} ${fill ? "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col" : ""}`}
      >
        <div className="space-y-3">
          <Select value={String(selected.id)} onValueChange={setSelectedId}>
            <SelectTrigger className="h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {opponents.map((o) => (
                <SelectItem key={o.id} value={String(o.id)}>
                  {o.name} ({o.games.length})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)] gap-1.5 text-center lg:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)]">
            <Stat label="Winst" value={summary.wins} />
            <Stat label="Remise" value={summary.draws} />
            <Stat label="Verlies" value={summary.losses} />
            <Stat
              label="Score"
              value={`${formatScore(summary.score)}/${summary.total}`}
            />
          </div>
        </div>

        <div
          className={`space-y-1 ${fill ? "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col" : ""}`}
        >
          <span className="text-xs text-muted-foreground">
            {summary.sortedGames.length}{" "}
            {summary.sortedGames.length === 1 ? "partij" : "partijen"}
          </span>
          <ScrollList
            className={
              fill
                ? "max-h-[16.5rem] lg:max-h-none lg:min-h-0 lg:flex-1"
                : wide
                  ? "max-h-[16.5rem] lg:max-h-[23rem]"
                  : ""
            }
          >
            {summary.sortedGames.map((game) => (
              <GameCard
                key={game.game_id}
                game={game}
                playerId={playerId}
                compact
              />
            ))}
          </ScrollList>
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="min-w-0 rounded border border-border/50 bg-muted/20 px-1 py-1.5">
      <div className="truncate text-[10px] uppercase text-muted-foreground">{label}</div>
      <div
        className={`whitespace-nowrap font-bold tabular-nums tracking-tight text-textColor ${
          String(value).length > 5 ? "text-base leading-7" : "text-lg"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
