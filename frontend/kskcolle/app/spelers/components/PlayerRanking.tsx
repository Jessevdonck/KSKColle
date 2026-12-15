"use client";

import { useMemo, useState } from "react";
import { getAll } from "../../api/index";
import PlayerTable from "./PlayerTable";
import useSWR from "swr";
import { PLAYER_LIST_SWR_OPTIONS } from "@/lib/swrConfig";
import AsyncData from "../../components/AsyncData";
import type { User } from "@/data/types";
import { Users, Trophy, AlertTriangle } from "lucide-react";

/** Actief lid: API `membership_valid`, anders lidgeld of (jeugd) jeugdlidgeld. */
function isActiveMember(u: User): boolean {
  if (u.membership_valid === true) return true;
  if (u.membership_valid === false) return false;
  if (u.lidgeld_betaald === true) return true;
  if (u.jeugdlidgeld_betaald === true) {
    const end = u.jeugdlidgeld_periode_eind;
    if (!end || new Date(end) > new Date()) return true;
  }
  return false;
}

export type PlayerRankingProps = {
  /** API-pad onder users/, bv. publicUsers of publicYouth */
  apiPath?: string;
  pageTitle?: string;
  registeredCountLabel?: string;
  sortHint?: string;
  tableTitle?: string;
  /** Titel van de tabel bij uitgebreide weergave (iedereen uit de API, ook niet-actieve leden). */
  fullListTableTitle?: string;
  /** @deprecated Gebruik `fullListTableTitle`. */
  inactiveTableTitle?: string;
  /** Toon schakelaar standaard vs volledige lijst (standaard aan). */
  showMembershipToggle?: boolean;
  /** Filter op stap (Stappenmethode) tonen: voor de jeugdledenlijst. */
  showStapFilter?: boolean;
};

export default function PlayerRanking({
  apiPath = "users/publicUsers",
  pageTitle = "Spelers Ranglijst Elio",
  registeredCountLabel = "geregistreerde spelers",
  sortHint = "Gesorteerd op Elio",
  tableTitle = "Ranglijst Elio",
  fullListTableTitle,
  inactiveTableTitle,
  showMembershipToggle = true,
  showStapFilter = false,
}: PlayerRankingProps = {}) {
  const resolvedFullListTitle =
    fullListTableTitle ??
    inactiveTableTitle ??
    "Volledige ranglijst clubrating";

  const {
    data: users = [],
    isLoading,
    error,
  } = useSWR<User[]>(apiPath, () => getAll(apiPath), PLAYER_LIST_SWR_OPTIONS);

  /** Uit = alleen actieve leden; aan = iedereen uit de API (ook ex-leden en spelers zonder clubrating). */
  const [showFullList, setShowFullList] = useState(false);

  /** "" = alle stappen, "geen" = zonder stap, anders het stapnummer */
  const [stap, setStap] = useState("");

  const displayUsers = useMemo(() => {
    let list = users;
    if (showMembershipToggle && !showFullList) list = list.filter(isActiveMember);
    if (showStapFilter && stap) {
      list = list.filter((u) => (stap === "geen" ? !u.jeugd_stap : u.jeugd_stap === Number(stap)));
    }
    return list;
  }, [users, showFullList, showMembershipToggle, showStapFilter, stap]);

  const noPlayersError = users.length === 0 && !isLoading && !error;
  const noFilteredPlayers =
    // Met een stapfilter blijft de tabel (met de filter) staan, zodat je hem kan terugzetten
    users.length > 0 && displayUsers.length === 0 && !stap && !isLoading && !error;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-surface rounded-lg p-6 text-center border border-border/50 shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-mainAccent mx-auto mb-3"></div>
          <p className="text-gray-600 text-base">Lijst wordt geladen...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-surface rounded-lg p-6 text-center border border-border/50 shadow-sm">
          <AlertTriangle className="h-9 w-9 text-red-500 mx-auto mb-2" />
          <h2 className="text-xl font-bold text-red-600 mb-2">
            Fout bij laden van spelers
          </h2>
          <p className="text-gray-600 text-sm">
            Er is een probleem opgetreden bij het ophalen van de
            spelersgegevens.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center gap-3">
            <div className="shrink-0">
              <Users className="h-5 w-5 text-mainAccent" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 md:text-2xl">{pageTitle}</h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600 mt-1">
                <div className="flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  <span>
                    {displayUsers.length} {registeredCountLabel}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Trophy className="h-3 w-3" />
                  <span>{sortHint}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <AsyncData loading={isLoading} error={error}>
          {noPlayersError ? (
            <div className="bg-surface rounded-lg overflow-hidden border border-border/50 shadow-sm">
              <div className="border-b border-border/50 bg-surface px-4 py-3">
                <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                  <Users className="text-mainAccent h-5 w-5" />
                  Geen Spelers
                </h2>
              </div>
              <div className="p-8 text-center" data-cy="no_users_message">
                <div className="bg-red-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                  <Users className="h-8 w-8 text-red-500" />
                </div>
                <h3 className="text-lg font-bold text-red-600 mb-2">
                  Geen spelers gevonden
                </h3>
                <p className="text-gray-600 text-sm">
                  Er zijn momenteel geen spelers in de database.
                </p>
              </div>
            </div>
          ) : noFilteredPlayers ? (
            <div className="bg-surface rounded-lg overflow-hidden border border-border/50 shadow-sm">
              <div className="border-b border-border/50 bg-surface px-4 py-3">
                <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                  <Users className="text-mainAccent h-5 w-5" />
                  Geen resultaten
                </h2>
              </div>
              <div className="p-8 text-center">
                <p className="text-gray-600 text-sm">
                  {showFullList
                    ? "Er zijn geen spelers in deze weergave."
                    : "Er zijn geen actieve leden in deze weergave."}
                </p>
              </div>
            </div>
          ) : (
            <PlayerTable
              users={displayUsers}
              tableTitle={showFullList ? resolvedFullListTitle : tableTitle}
              membershipToggleSlot={
                showMembershipToggle && users.length > 0 ? (
                  <div className="flex items-center gap-4 shrink-0">
                  {showStapFilter && (
                    <select
                      value={stap}
                      onChange={(e) => setStap(e.target.value)}
                      aria-label="Filter op stap"
                      className="h-8 rounded-md border border-neutral-300 bg-white px-2 text-sm font-medium text-gray-700 focus:border-mainAccent focus:outline-none"
                    >
                      <option value="">Alle stappen</option>
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          Stap {n}
                        </option>
                      ))}
                      <option value="geen">Geen stap</option>
                    </select>
                  )}
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showFullList}
                      aria-label="Toon alle spelers, ook niet-actieve leden"
                      data-cy="membership_inactive_toggle"
                      onClick={() => setShowFullList(!showFullList)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-white/80 focus:ring-offset-2 focus:ring-offset-mainAccentDark ${
                        showFullList ? "bg-mainAccent" : "bg-gray-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                          showFullList ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                    <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                      Alle spelers
                    </span>
                  </div>
                  </div>
                ) : undefined
              }
            />
          )}
        </AsyncData>
      </div>
    </div>
  );
}
