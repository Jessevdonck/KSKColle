"use client";

import type { ReactNode } from "react";
import type { GameWithRoundAndTournament } from "@/data/types";
import { normalizedResultForDisplay } from "@/lib/gameResultDisplay";
import {
  countsAsSpeeldagPartij,
  isDrawResult,
  normalizeResultFlat,
} from "@/lib/countsAsSpeeldagPartij";

/**
 * Soort partij op het profiel: gewone partijen (Elio, zomer inbegrepen), blitz (Blitz-Elio)
 * of jeugd. Jeugdpartijen tellen niet mee voor een rating en hebben dus geen grafiek.
 */
export type RatingKind = "elio" | "blitz" | "jeugd";

/** Volgorde van de keuzeknoppen op het profiel */
export const KIND_ORDER: RatingKind[] = ["elio", "blitz", "jeugd"];

export const RATING_KINDS: Record<
  RatingKind,
  { label: string; color: string }
> = {
  elio: { label: "Elio", color: "var(--main-accent)" },
  blitz: { label: "Blitz-Elio", color: "#0ea5e9" },
  jeugd: { label: "Jeugd", color: "#16a34a" },
};

/**
 * Jeugdtoernooien apart (ook jeugdblitz); blitz- en snelschaakkampioenschappen tellen voor de
 * Blitz-Elio, al de rest als gewone partij.
 */
export const ratingKindOf = (game: GameWithRoundAndTournament): RatingKind => {
  if (game.round?.tournament?.is_youth) return "jeugd";
  const naam = (game.round?.tournament?.naam ?? "").toLowerCase();
  return naam.includes("blitz") || naam.includes("snelschaak")
    ? "blitz"
    : "elio";
};

/** Knoppen om te wisselen tussen Elio, Blitz-Elio en Jeugd; verborgen als er maar één soort is. */
export function RatingKindToggle({
  value,
  onChange,
  available,
}: {
  value: RatingKind;
  onChange: (kind: RatingKind) => void;
  available: RatingKind[];
}) {
  if (available.length < 2) return null;
  return (
    <div
      className="inline-flex rounded-full border border-border/60 bg-muted/40 p-0.5"
      role="group"
      aria-label="Soort rating"
    >
      {available.map((kind) => (
        <button
          key={kind}
          type="button"
          onClick={() => onChange(kind)}
          aria-pressed={value === kind}
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
            value === kind
              ? "bg-surface text-textColor shadow-sm"
              : "text-muted-foreground hover:text-textColor"
          }`}
        >
          {RATING_KINDS[kind].label}
        </button>
      ))}
    </div>
  );
}

/** Lijst die zelf scrolt (ongeveer vijf partijen hoog) in plaats van pagina's met pijltjes. */
export function ScrollList({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`space-y-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin] ${
        className.includes("max-h-") ? "" : "max-h-[16.5rem]"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/** Score van de profielspeler in een beslist resultaat (forfait inbegrepen), anders null. */
export const scoreFor = (
  game: GameWithRoundAndTournament,
  playerId: number,
): number | null => {
  const result = normalizedResultForDisplay(
    game.result ?? null,
    game.uitgestelde_datum,
  );
  if (!countsAsSpeeldagPartij(result, game.speler2_id)) return null;
  const flat = normalizeResultFlat(result);
  const isWhite = game.speler1_id === playerId;
  if (flat.startsWith("1-0")) return isWhite ? 1 : 0;
  if (flat.startsWith("0-1")) return isWhite ? 0 : 1;
  if (isDrawResult(result)) return 0.5;
  return 0; // dubbel forfait
};

export const formatScore = (score: number) =>
  Number.isInteger(score) ? String(score) : score.toFixed(1).replace(".", ",");
