"use client";

import * as React from "react";
import Link from "next/link";
import { calculateStandings } from "./Standings";
import { getTieBreakColumnLabel } from "./tieBreakLente";

const createUrlFriendlyName = (voornaam: string, achternaam: string) =>
  `${voornaam.toLowerCase()}_${achternaam.toLowerCase()}`.replace(/\s+/g, "_");

type Game = {
  game_id: number;
  result: string | null;
  speler1: { user_id: number; voornaam: string; achternaam: string };
  speler2: { user_id: number; voornaam: string; achternaam: string } | null;
};

type Round = {
  round_id: number | null;
  ronde_nummer: number;
  games: Game[];
  ronde_datum?: string | null;
  startuur?: string;
  type: "REGULAR" | "MAKEUP";
  label?: string | null;
  is_sevilla_imported?: boolean;
};

type Tournament = {
  tournament_id: number;
  naam: string;
  class_name?: string | null;
  rondes: number;
  type: "SWISS" | "ROUND_ROBIN";
  rating_enabled?: boolean;
  megaschaak_enabled?: boolean;
  is_youth?: boolean;
  participations: Array<{
    user: {
      user_id: number;
      voornaam: string;
      achternaam: string;
      schaakrating_elo?: number;
    };
    sevilla_rating_change?: number | null;
    tie_break?: number | null;
    score?: number | null;
  }>;
};

interface CrossTableProps {
  tournament: Tournament;
  rounds: Round[];
}

export default function CrossTable({ tournament, rounds }: CrossTableProps) {
  const tieBreakColumnLabel = getTieBreakColumnLabel(tournament);

  // Calculate standings to get sorted players and their stats
  const standings = React.useMemo(() => {
    return calculateStandings(tournament, rounds);
  }, [tournament, rounds]);

  type CrossTableCell = {
    score: number | null;
    isForfeitLoss: boolean;
    displayValue?: string;
    /** Aantal partijen tegen deze tegenstander (dubbele rondes: 2) */
    games?: number;
  };

  // Dubbele rondes (bv. Lente vijfde klasse): beide partijen optellen i.p.v. overschrijven.
  // Inhaaldagen bevatten kopieën van partijen uit een gewone ronde: die vullen enkel een lege cel.
  const mergeCell = (
    prev: CrossTableCell | undefined,
    next: CrossTableCell,
    isMakeup: boolean,
  ): CrossTableCell => {
    if (!prev || prev.score === null) return { ...next, games: 1 };
    if (isMakeup) return prev;
    return {
      score: (prev.score ?? 0) + (next.score ?? 0),
      isForfeitLoss: prev.isForfeitLoss || next.isForfeitLoss,
      displayValue: undefined,
      games: (prev.games ?? 1) + 1,
    };
  };

  // Build cross table data - map of playerId -> opponentId -> result metadata
  const crossTableData = React.useMemo(() => {
    const data = new Map<number, Map<number, CrossTableCell>>();

    // Initialize all player combinations
    standings.forEach((player1) => {
      const playerMap = new Map<number, CrossTableCell>();
      standings.forEach((player2) => {
        if (player1.user_id !== player2.user_id) {
          playerMap.set(player2.user_id, {
            score: null,
            isForfeitLoss: false,
          });
        }
      });
      data.set(player1.user_id, playerMap);
    });

    // Fill in actual game results
    rounds.forEach((round) => {
      round.games.forEach((game) => {
        if (!game.speler2) return; // Skip bye games

        const player1Id = game.speler1.user_id;
        const player2Id = game.speler2.user_id;

        const compactResult = String(game.result || "").replace(/\s+/g, "");

        // Determine result from player1's perspective (1 = win, 0.5 = draw, 0 = loss)
        let result: number | null = null;
        let displayValue: string | undefined;
        if (compactResult) {
          if (compactResult === "1-0" || compactResult === "1-0R") {
            result = 1; // Player1 wins
          } else if (compactResult === "0-1" || compactResult === "0-1R") {
            result = 0; // Player1 loses
          } else if (
            compactResult === "1/2-1/2" ||
            compactResult === "½-½" ||
            compactResult === "-" ||
            compactResult === "1/2-1/2R" ||
            compactResult === "½-½R"
          ) {
            result = 0.5; // Draw (Sevilla gebruikt vaak "-")
          } else if (compactResult === "0-0R") {
            result = 0;
            displayValue = "0";
          }
        }

        const player1ForfeitLoss =
          compactResult === "0-1R" || compactResult === "0-0R";
        const player2ForfeitLoss =
          compactResult === "1-0R" || compactResult === "0-0R";

        // Store result from player1's perspective
        const isMakeup = round.type === "MAKEUP";
        const player1Map = data.get(player1Id);
        if (player1Map && result !== null) {
          player1Map.set(
            player2Id,
            mergeCell(
              player1Map.get(player2Id),
              { score: result, isForfeitLoss: player1ForfeitLoss, displayValue },
              isMakeup,
            ),
          );
        }

        // Store result from player2's perspective (inverted)
        const player2Map = data.get(player2Id);
        if (player2Map && result !== null) {
          const player2Score =
            compactResult === "0-0R"
              ? 0
              : result === 1
                ? 0
                : result === 0
                  ? 1
                  : 0.5;
          player2Map.set(
            player1Id,
            mergeCell(
              player2Map.get(player1Id),
              { score: player2Score, isForfeitLoss: player2ForfeitLoss, displayValue },
              isMakeup,
            ),
          );
        }
      });
    });

    return data;
  }, [standings, rounds]);

  // Get result cell class
  const getResultClass = (
    result: number | null,
    isForfeitLoss: boolean,
    games = 1,
  ) => {
    if (isForfeitLoss) return "bg-gray-300 text-gray-700";
    if (result === null) return "bg-gray-50 text-gray-400";
    // Bij meerdere partijen tegen dezelfde tegenstander: kleur volgens het totaal
    const share = result / Math.max(games, 1);
    if (share > 0.5) return "bg-green-100 text-green-800";
    if (share < 0.5) return "bg-red-100 text-red-800";
    return "bg-blue-100 text-blue-800";
  };

  if (standings.length === 0) {
    return (
      <div className="bg-surface rounded-lg shadow-md p-6">
        <p className="text-gray-500 text-center">Geen spelers gevonden</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Desktop Table */}
      <div className="hidden md:block bg-surface rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table
            className="border-collapse text-xs"
            style={{ tableLayout: "fixed", width: "100%" }}
          >
            <thead>
              <tr className="bg-gradient-to-r from-mainAccent to-mainAccentDark">
                <th
                  className="sticky left-0 z-20 bg-gradient-to-r from-mainAccent to-mainAccentDark border-r border-white/20 px-2 py-2 text-center font-semibold text-white"
                  style={{ width: "40px" }}
                >
                  #
                </th>
                <th
                  className="sticky left-[40px] z-20 bg-gradient-to-r from-mainAccent to-mainAccentDark border-r border-white/20 px-3 py-2 text-left font-semibold text-white"
                  style={{ width: "200px" }}
                >
                  Naam
                </th>
                <th
                  className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                  style={{ width: "35px" }}
                >
                  PT
                </th>
                <th
                  className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                  style={{ width: "35px" }}
                >
                  Part
                </th>
                {!tournament.is_youth && (
                  <th
                    className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                    style={{ width: "50px" }}
                  >
                    Elio
                  </th>
                )}
                <th
                  className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                  style={{ width: "50px" }}
                >
                  {tieBreakColumnLabel}
                </th>
                {/* Column headers with player names (vertical) */}
                {standings.map((player) => (
                  <th
                    key={player.user_id}
                    className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white last:border-r-0"
                    style={{
                      width: "35px",
                      minWidth: "30px",
                      height: "95px",
                    }}
                  >
                    <div className="flex items-center justify-center h-full">
                      <div
                        className="text-[10px] leading-tight"
                        style={{
                          writingMode: "vertical-rl",
                          textOrientation: "mixed",
                          transform: "rotate(180deg)",
                        }}
                      >
                        <Link
                          href={`/profile/${createUrlFriendlyName(player.voornaam, player.achternaam)}`}
                          className="hover:text-[#fef08a] transition-colors inline-block"
                          title={`${player.voornaam} ${player.achternaam}`}
                        >
                          <span className="whitespace-nowrap">
                            {player.voornaam.substring(0, 1)}.{" "}
                            {player.achternaam}
                          </span>
                        </Link>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {standings.map((player, rowIndex) => {
                const playerResults = crossTableData.get(player.user_id);
                return (
                  <tr
                    key={player.user_id}
                    className={rowIndex % 2 === 0 ? "bg-surface" : "bg-gray-50"}
                  >
                    {/* Position number */}
                    <td
                      className="sticky left-0 z-10 bg-inherit border-r border-gray-200 px-2 py-2 text-center font-bold text-gray-700"
                      style={{ width: "40px" }}
                    >
                      {rowIndex + 1}
                    </td>
                    {/* Player name */}
                    <td
                      className="sticky left-[40px] z-10 bg-inherit border-r border-gray-200 px-3 py-2 font-medium text-gray-900"
                      style={{ width: "200px" }}
                    >
                      <Link
                        href={`/profile/${createUrlFriendlyName(player.voornaam, player.achternaam)}`}
                        className="hover:text-mainAccent transition-colors truncate block"
                        title={`${player.voornaam} ${player.achternaam}`}
                      >
                        {player.voornaam} {player.achternaam}
                      </Link>
                    </td>
                    {/* Points */}
                    <td
                      className="border-r border-gray-200 px-1 py-2 text-center font-bold text-gray-900"
                      style={{ width: "35px" }}
                    >
                      {player.score}
                    </td>
                    {/* Games played */}
                    <td
                      className="border-r border-gray-200 px-1 py-2 text-center text-gray-700"
                      style={{ width: "35px" }}
                    >
                      {player.gamesPlayed}
                    </td>
                    {/* Elio */}
                    {!tournament.is_youth && (
                      <td
                        className="border-r border-gray-200 px-1 py-2 text-center text-gray-700"
                        style={{ width: "50px" }}
                      >
                        {player.schaakrating_elo || "-"}
                      </td>
                    )}
                    {/* Tie-break (Bh-W of SB) */}
                    <td
                      className="border-r border-gray-200 px-1 py-2 text-center text-gray-700"
                      style={{ width: "50px" }}
                    >
                      {player.tieBreak.toFixed(2)}
                    </td>
                    {/* Game results */}
                    {standings.map((opponent) => {
                      if (player.user_id === opponent.user_id) {
                        return (
                          <td
                            key={opponent.user_id}
                            className="border-r border-gray-200 px-1 py-2 text-center bg-green-50 last:border-r-0"
                            style={{ width: "35px", minWidth: "30px" }}
                          >
                            <span className="text-gray-600 font-semibold">
                              x
                            </span>
                          </td>
                        );
                      }
                      const cell = playerResults?.get(opponent.user_id);
                      const result = cell?.score ?? null;
                      return (
                        <td
                          key={opponent.user_id}
                          className={`border-r border-gray-200 px-1 py-2 text-center font-medium last:border-r-0 ${getResultClass(result, cell?.isForfeitLoss ?? false, cell?.games ?? 1)}`}
                          style={{ width: "35px", minWidth: "30px" }}
                        >
                          {cell?.displayValue ??
                            (result !== null && result !== undefined
                              ? result
                              : "-")}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile View - Full cross table with horizontal scroll */}
      <div className="md:hidden bg-surface rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table
            className="border-collapse text-xs"
            style={{ tableLayout: "fixed", width: "100%" }}
          >
            <thead>
              <tr className="bg-gradient-to-r from-mainAccent to-mainAccentDark">
                <th
                  className="sticky left-0 z-20 bg-gradient-to-r from-mainAccent to-mainAccentDark border-r border-white/20 px-2 py-2 text-center font-semibold text-white"
                  style={{ width: "30px" }}
                >
                  #
                </th>
                <th
                  className="sticky left-[30px] z-20 bg-gradient-to-r from-mainAccent to-mainAccentDark border-r border-white/20 px-2 py-2 text-left font-semibold text-white"
                  style={{ width: "120px" }}
                >
                  Naam
                </th>
                <th
                  className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                  style={{ width: "30px" }}
                >
                  PT
                </th>
                <th
                  className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                  style={{ width: "30px" }}
                >
                  Part
                </th>
                {!tournament.is_youth && (
                  <th
                    className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                    style={{ width: "40px" }}
                  >
                    Elio
                  </th>
                )}
                <th
                  className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white"
                  style={{ width: "40px" }}
                >
                  {tieBreakColumnLabel}
                </th>
                {/* Column headers with player names (vertical) */}
                {standings.map((player) => (
                  <th
                    key={player.user_id}
                    className="border-r border-white/20 px-1 py-2 text-center font-semibold text-white last:border-r-0"
                    style={{
                      width: "35px",
                      minWidth: "30px",
                      height: "95px",
                    }}
                  >
                    <div className="flex items-center justify-center h-full">
                      <div
                        className="text-[9px] leading-tight"
                        style={{
                          writingMode: "vertical-rl",
                          textOrientation: "mixed",
                          transform: "rotate(180deg)",
                        }}
                      >
                        <Link
                          href={`/profile/${createUrlFriendlyName(player.voornaam, player.achternaam)}`}
                          className="hover:text-[#fef08a] transition-colors inline-block"
                          title={`${player.voornaam} ${player.achternaam}`}
                        >
                          <span className="whitespace-nowrap">
                            {player.voornaam.substring(0, 1)}.{" "}
                            {player.achternaam}
                          </span>
                        </Link>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {standings.map((player, rowIndex) => {
                const playerResults = crossTableData.get(player.user_id);
                return (
                  <tr
                    key={player.user_id}
                    className={rowIndex % 2 === 0 ? "bg-surface" : "bg-gray-50"}
                  >
                    {/* Position number */}
                    <td
                      className="sticky left-0 z-10 bg-inherit border-r border-gray-200 px-2 py-2 text-center font-bold text-gray-700"
                      style={{ width: "30px" }}
                    >
                      {rowIndex + 1}
                    </td>
                    {/* Player name */}
                    <td
                      className="sticky left-[30px] z-10 bg-inherit border-r border-gray-200 px-2 py-2 font-medium text-gray-900 text-[10px]"
                      style={{ width: "120px" }}
                    >
                      <Link
                        href={`/profile/${createUrlFriendlyName(player.voornaam, player.achternaam)}`}
                        className="hover:text-mainAccent transition-colors truncate block"
                        title={`${player.voornaam} ${player.achternaam}`}
                      >
                        {player.voornaam} {player.achternaam}
                      </Link>
                    </td>
                    {/* Points */}
                    <td
                      className="border-r border-gray-200 px-1 py-2 text-center font-bold text-gray-900"
                      style={{ width: "30px" }}
                    >
                      {player.score}
                    </td>
                    {/* Games played */}
                    <td
                      className="border-r border-gray-200 px-1 py-2 text-center text-gray-700"
                      style={{ width: "30px" }}
                    >
                      {player.gamesPlayed}
                    </td>
                    {/* Elio */}
                    {!tournament.is_youth && (
                      <td
                        className="border-r border-gray-200 px-1 py-2 text-center text-gray-700"
                        style={{ width: "40px" }}
                      >
                        {player.schaakrating_elo || "-"}
                      </td>
                    )}
                    {/* Tie-break (Bh-W of SB) */}
                    <td
                      className="border-r border-gray-200 px-1 py-2 text-center text-gray-700"
                      style={{ width: "40px" }}
                    >
                      {player.tieBreak.toFixed(2)}
                    </td>
                    {/* Game results */}
                    {standings.map((opponent) => {
                      if (player.user_id === opponent.user_id) {
                        return (
                          <td
                            key={opponent.user_id}
                            className="border-r border-gray-200 px-1 py-2 text-center bg-green-50 last:border-r-0"
                            style={{ width: "35px", minWidth: "30px" }}
                          >
                            <span className="text-gray-600 font-semibold">
                              x
                            </span>
                          </td>
                        );
                      }
                      const cell = playerResults?.get(opponent.user_id);
                      const result = cell?.score ?? null;
                      return (
                        <td
                          key={opponent.user_id}
                          className={`border-r border-gray-200 px-1 py-2 text-center font-medium last:border-r-0 ${getResultClass(result, cell?.isForfeitLoss ?? false, cell?.games ?? 1)}`}
                          style={{ width: "35px", minWidth: "30px" }}
                        >
                          {cell?.displayValue ??
                            (result !== null && result !== undefined
                              ? result
                              : "-")}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
