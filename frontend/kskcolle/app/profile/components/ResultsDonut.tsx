"use client";

import { useMemo, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { PieChart as PieIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { GameWithRoundAndTournament } from "@/data/types";
import { normalizedResultForDisplay } from "@/lib/gameResultDisplay";
import {
  countsAsSpeeldagPartij,
  isDrawResult,
  normalizeResultFlat,
} from "@/lib/countsAsSpeeldagPartij";
import { GameCard } from "./GameCard";
import PlayerHighlights from "./PlayerHighlights";
import {
  KIND_ORDER,
  RATING_KINDS,
  RatingKindToggle,
  ScrollList,
  ratingKindOf,
  type RatingKind,
} from "./RatingKind";

type Outcome = "win" | "draw" | "loss";

/** Remise krijgt op de hele site hetzelfde geel als in deze cirkel */
const OUTCOMES: Array<{ key: Outcome; label: string; color: string }> = [
  { key: "win", label: "Overwinningen", color: "#22c55e" },
  { key: "draw", label: "Remises", color: "#eab308" },
  { key: "loss", label: "Nederlagen", color: "#ef4444" },
];

function outcomeOf(
  game: GameWithRoundAndTournament,
  playerId: number,
): Outcome | null {
  const result = normalizedResultForDisplay(
    game.result ?? null,
    game.uitgestelde_datum,
  );
  if (!countsAsSpeeldagPartij(result, game.speler2_id)) return null;
  const flat = normalizeResultFlat(result);
  const isWhite = game.speler1_id === playerId;
  if (isDrawResult(result)) return "draw";
  if (flat.startsWith("1-0")) return isWhite ? "win" : "loss";
  if (flat.startsWith("0-1")) return isWhite ? "loss" : "win";
  return null;
}

/**
 * Resultaten in één cirkel, standaard voor de Elio; met de knoppen wissel je naar de Blitz-Elio.
 * Daaronder de cijfers en hoogtepunten van dezelfde soort partijen. Een klik op een stuk van
 * de cirkel toont de partijen die erin zitten.
 */
export default function ResultsDonut({
  games,
  playerId,
  wide = false,
}: {
  games: GameWithRoundAndTournament[];
  playerId: number;
  /** Brede kaart: op desktop de cirkel links en alle cijfers rechts in rijen van vier */
  wide?: boolean;
}) {
  const [kindChoice, setKind] = useState<RatingKind>("elio");
  const [selected, setSelected] = useState<Outcome | null>(null);

  const grouped = useMemo(() => {
    const out: Record<
      RatingKind,
      { all: GameWithRoundAndTournament[] } & Record<
        Outcome,
        GameWithRoundAndTournament[]
      >
    > = {
      elio: { all: [], win: [], loss: [], draw: [] },
      blitz: { all: [], win: [], loss: [], draw: [] },
      jeugd: { all: [], win: [], loss: [], draw: [] },
    };
    for (const g of games) {
      const o = outcomeOf(g, playerId);
      if (!o) continue;
      const set = out[ratingKindOf(g)];
      set[o].push(g);
      set.all.push(g);
    }
    for (const set of Object.values(out))
      for (const list of Object.values(set))
        list.sort(
          (a, b) =>
            new Date(b.round?.ronde_datum ?? 0).getTime() -
            new Date(a.round?.ronde_datum ?? 0).getTime(),
        );
    return out;
  }, [games, playerId]);

  const available = KIND_ORDER.filter(
    (k) => grouped[k].all.length > 0,
  );
  const kind = available.includes(kindChoice) ? kindChoice : available[0];

  if (!kind) {
    return (
      <Card className="h-full border border-border/50">
        <CardHeader className="px-4 py-3">
          <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
            <PieIcon className="h-4 w-4 text-mainAccent" />
            Resultaten
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-0 text-sm text-muted-foreground">
          Nog geen gespeelde partijen.
        </CardContent>
      </Card>
    );
  }

  const set = grouped[kind];
  const total = set.all.length;
  const count = (o: Outcome) => set[o].length;
  // Score in procent: (winst + ½ × remise) / partijen
  const winPct = Math.round(((count("win") + count("draw") / 2) / total) * 100);
  const data = OUTCOMES.map((o) => ({ ...o, value: count(o.key) })).filter(
    (d) => d.value > 0,
  );
  const selectedGames = selected ? set[selected] : [];

  return (
    <Card className="h-full border border-border/50">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-4 py-3">
        <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
          <PieIcon className="h-4 w-4 text-mainAccent" />
          Resultaten
        </CardTitle>
        <RatingKindToggle
          value={kind}
          onChange={setKind}
          available={available}
        />
      </CardHeader>
      <CardContent
        className={`px-4 pb-4 pt-0 ${wide ? "flex flex-col gap-3 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-center lg:gap-5" : "space-y-3"}`}
      >
        <div className="space-y-3">
          <div className="relative h-[150px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={46}
                  outerRadius={70}
                  paddingAngle={2}
                  isAnimationActive={false}
                  onClick={(d: { key?: Outcome }) =>
                    d?.key && setSelected(d.key)
                  }
                  className="cursor-pointer"
                >
                  {data.map((d) => (
                    <Cell
                      key={d.key}
                      fill={d.color}
                      className="cursor-pointer outline-none"
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number, n: string) => [`${v} partijen`, n]}
                  wrapperStyle={{ zIndex: 20 }}
                />
              </PieChart>
            </ResponsiveContainer>
            {/* Midden: aantal partijen */}
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
              <span className="text-xl font-bold tabular-nums text-textColor">
                {total}
              </span>
              <span className="text-[10px] uppercase text-muted-foreground">
                partijen
              </span>
            </div>
          </div>
          <p className="-mt-1 text-center text-[11px] text-muted-foreground">
            Klik op de cirkel voor de partijen
          </p>
        </div>

        <div className="space-y-2">
          {/* Cijfers van de gekozen soort; de kleurbolletjes dienen meteen als legende van de cirkel */}
          <div
            className={`grid grid-cols-2 gap-2 ${wide ? "lg:grid-cols-4" : ""}`}
          >
            {OUTCOMES.map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={() => count(o.key) > 0 && setSelected(o.key)}
                className="rounded border border-border/50 bg-muted/20 px-2.5 py-1.5 text-left transition-colors hover:border-mainAccent/50"
              >
                <div className="flex items-center gap-1.5 text-[10px] uppercase text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: o.color }}
                  />
                  {o.label}
                </div>
                <div className="text-lg font-bold tabular-nums text-textColor">
                  {count(o.key)}
                </div>
              </button>
            ))}
            <div className="rounded border border-border/50 bg-muted/20 px-2.5 py-1.5">
              <div className="text-[10px] uppercase text-muted-foreground">
                Winstpercentage
              </div>
              <div className="text-lg font-bold tabular-nums text-textColor">
                {winPct}%
              </div>
            </div>
          </div>

          <PlayerHighlights
            games={set.all}
            playerId={playerId}
            stacked={!wide}
            zonderRating={kind === "jeugd"}
          />
        </div>
      </CardContent>

      <GamesDialog
        title={
          selected
            ? `${OUTCOMES.find((o) => o.key === selected)!.label} · ${RATING_KINDS[kind].label} (${selectedGames.length})`
            : ""
        }
        games={selectedGames}
        playerId={playerId}
        open={selected !== null}
        onClose={() => setSelected(null)}
      />
    </Card>
  );
}

function GamesDialog({
  title,
  games,
  playerId,
  open,
  onClose,
}: {
  title: string;
  games: GameWithRoundAndTournament[];
  playerId: number;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] w-[calc(100vw-1.5rem)] max-w-lg max-h-[90vh] overflow-hidden gap-3 p-4 sm:p-5 rounded-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="pr-6 text-base">{title}</DialogTitle>
        </DialogHeader>
        <ScrollList className="max-h-[70vh]">
          {games.map((g) => (
            <GameCard key={g.game_id} game={g} playerId={playerId} compact />
          ))}
        </ScrollList>
      </DialogContent>
    </Dialog>
  );
}
