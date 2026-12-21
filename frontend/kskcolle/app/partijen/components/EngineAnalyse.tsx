"use client";

import { BookOpen, Cpu, Loader2 } from "lucide-react";
import type { Opening } from "@/lib/useOpening";
import {
  type EngineLijn,
  type EngineResultaat,
  scoreTekst,
  witPercentage,
} from "@/lib/useStockfish";

/** Verticale evaluatiebalk naast het bord. Wit zit onderaan wanneer het bord vanuit wit getoond wordt. */
export function EvalBalk({
  resultaat,
  orientatie,
}: {
  resultaat: EngineResultaat;
  orientatie: "white" | "black";
}) {
  const beste = resultaat.lijnen[0];
  const pct = beste ? witPercentage(beste.score) : 50;
  const tekst = beste ? scoreTekst(beste.score) : "";
  const witVoor = beste
    ? beste.score.type === "mate"
      ? beste.score.waarde > 0
      : beste.score.waarde >= 0
    : true;
  const witOnder = orientatie === "white";
  // Label staat aan de kant van de partij die voorstaat
  const labelOnder = witVoor === witOnder;

  // py-5 / sm:py-6 = hoogte van de coördinatenrij boven en onder het bord, zodat de balk
  // precies naast de 64 velden staat
  return (
    <div className="flex w-5 shrink-0 self-stretch py-5 sm:py-6">
      <div
        className="relative w-full overflow-hidden rounded-sm border border-[#262421] bg-[#403d39]"
        title={tekst ? `Evaluatie: ${tekst}` : "Evaluatie"}
        aria-label={tekst ? `Evaluatie ${tekst}` : "Evaluatie"}
      >
        <div
          className={`absolute inset-x-0 bg-[#f5f5f5] transition-[height] duration-500 ease-out ${witOnder ? "bottom-0" : "top-0"}`}
          style={{ height: `${pct}%` }}
        />
        {tekst && (
          <span
            className={`absolute inset-x-0 text-center text-[9px] font-semibold leading-none tabular-nums ${
              labelOnder ? "bottom-1" : "top-1"
            } ${witVoor ? "text-[#262421]" : "text-[#f5f5f5]"}`}
          >
            {tekst.replace(/^\+/, "")}
          </span>
        )}
      </div>
    </div>
  );
}

function lijnTekst(fen: string, zetten: string[]): string {
  const [, kleur, , , , nr] = fen.split(" ");
  let nummer = Number(nr) || 1;
  let wit = kleur !== "b";
  const delen: string[] = [];
  zetten.forEach((san, i) => {
    if (wit) delen.push(`${nummer}. ${san}`);
    else delen.push(i === 0 ? `${nummer}… ${san}` : san);
    if (!wit) nummer++;
    wit = !wit;
  });
  return delen.join(" ");
}

function ScoreBadge({ lijn }: { lijn: EngineLijn }) {
  const witVoor =
    lijn.score.type === "mate" ? lijn.score.waarde > 0 : lijn.score.waarde >= 0;
  return (
    <span
      className={`inline-flex w-12 shrink-0 justify-center rounded px-1 py-0.5 text-[11px] font-semibold tabular-nums ${
        witVoor
          ? "bg-[#f5f5f5] text-[#262421] ring-1 ring-[#d4d4d4]"
          : "bg-[#403d39] text-[#f5f5f5]"
      }`}
    >
      {scoreTekst(lijn.score)}
    </span>
  );
}

/** Paneel met de status van de engine en de 3 beste varianten voor de stelling op het bord. */
export function EngineLijnen({
  resultaat,
  fen,
  aan,
  onWissel,
}: {
  resultaat: EngineResultaat;
  fen: string;
  aan: boolean;
  onWissel: () => void;
}) {
  const { status, diepte, lijnen } = resultaat;
  return (
    <div className="rounded-md border border-neutral-200 bg-white/60 p-2 text-xs dark:bg-transparent">
      <div className="flex items-center gap-2">
        <Cpu className="h-3.5 w-3.5 text-mainAccent" />
        <span className="font-semibold text-textColor">Stockfish 19</span>
        <span className="text-muted-foreground">
          {!aan && "uitgeschakeld"}
          {aan && status === "laden" && "engine laden…"}
          {aan &&
            (status === "denken" || status === "klaar") &&
            `diepte ${diepte}`}
          {aan && status === "einde" && resultaat.eindeTekst}
          {aan && status === "fout" && "kon niet starten"}
        </span>
        {aan && (status === "laden" || status === "denken") && (
          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
        )}
        <button
          type="button"
          role="switch"
          aria-checked={aan}
          aria-label="Engine aan of uit"
          onClick={onWissel}
          className={`ml-auto relative h-4 w-7 shrink-0 rounded-full transition-colors ${aan ? "bg-mainAccent" : "bg-neutral-300"}`}
        >
          <span
            className={`absolute top-0.5 h-3 w-3 rounded-full bg-[#ffffff] shadow transition-[left] ${aan ? "left-3.5" : "left-0.5"}`}
          />
        </button>
      </div>

      {aan && status !== "einde" && status !== "fout" && (
        <ul className="mt-1.5 space-y-1">
          {[0, 1, 2].map((i) => {
            const lijn = lijnen[i];
            if (!lijn && status === "klaar") return null; // minder dan 3 legale zetten
            return (
              <li key={i} className="flex min-h-[20px] items-center gap-2">
                {lijn ? (
                  <>
                    <ScoreBadge lijn={lijn} />
                    <span
                      className="truncate text-textColor"
                      title={lijnTekst(fen, lijn.zetten)}
                    >
                      {lijnTekst(fen, lijn.zetten)}
                    </span>
                  </>
                ) : (
                  <span className="h-3 w-full animate-pulse rounded bg-neutral-200" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Subtiele regel met de herkende opening, boven het enginepaneel. */
export function OpeningRegel({ opening }: { opening: Opening | null }) {
  if (!opening) return null;
  const tekst = `${opening.eco} · ${opening.naam}`;
  return (
    <div
      className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground"
      title={tekst}
    >
      <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        <span className="font-medium tabular-nums">{opening.eco}</span>
        <span className="mx-1">·</span>
        {opening.naam}
      </span>
    </div>
  );
}
