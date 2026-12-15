"use client";

import useSWR from "swr";
import { useParams } from "next/navigation";
import PlayerHeader from "./PlayerHeader";
import Palmares from "./Palmares";
import RecentGames from "./RecentGames";
import UpcomingGames from "./UpcomingGames";
import EloHistoryChart, { type Contribution } from "./EloHistoryChart";
import ResultsDonut from "./ResultsDonut";
import HeadToHead from "./HeadToHead";
import AsyncData from "../../components/AsyncData";
import {
  getById,
  getUserBlitzHistory,
  getUserFideHistory,
  getUserEloHistory,
  getUserEloContributions,
} from "../../api/index";
import type { User, GameWithRoundAndTournament } from "../../../data/types";
import { useAuth } from "../../contexts/auth";
import { normalizedResultForDisplay } from "@/lib/gameResultDisplay";
import { useProfileNames } from "@/lib/profileLinks";

function slugToNameParts(
  slug: string | undefined,
): { voornaam: string; achternaam: string } | null {
  if (!slug?.trim()) return null;
  const decoded = decodeURIComponent(slug);
  const parts = decoded.split("_").filter(Boolean);
  if (parts.length === 0) return null;
  const formatPart = (part: string) =>
    part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
  return {
    voornaam: formatPart(parts[0]),
    achternaam: parts.slice(1).map(formatPart).join(" "),
  };
}

export default function PlayerProfile() {
  const { user: currentUser } = useAuth();
  const params = useParams();
  const slug = typeof params.name === "string" ? params.name : params.name?.[0];
  const { findBySlug } = useProfileNames();
  // Exacte naam uit de profielenlijst (werkt ook bij voornamen met een spatie);
  // anders de naam afleiden uit de URL zoals voorheen.
  const nameParts = findBySlug(slug) ?? slugToNameParts(slug);
  const voornaam = nameParts?.voornaam ?? "";
  const achternaam = nameParts?.achternaam ?? "";

  const userEndpoint = nameParts
    ? currentUser
      ? `users/by-name?voornaam=${encodeURIComponent(voornaam)}&achternaam=${encodeURIComponent(achternaam)}`
      : `users/by-name/public?voornaam=${encodeURIComponent(voornaam)}&achternaam=${encodeURIComponent(achternaam)}`
    : null;

  const { data: player, error: playerError } = useSWR<User>(
    nameParts ? ["player", voornaam.toLowerCase(), achternaam.toLowerCase(), currentUser?.user_id] : null,
    () => getById(userEndpoint!),
  );

  const { data: eloHistory } = useSWR<
    Array<{ period: string; rating: number }>
  >(
    player ? ["eloHistory", player.user_id] : null,
    () => getUserEloHistory(player!.user_id),
    { revalidateOnFocus: false },
  );

  const { data: blitzHistory } = useSWR<
    Array<{
      period: string;
      rating: number;
      rating_change?: number;
      tournament?: { naam: string; class_name: string | null };
    }>
  >(
    player ? ["blitzHistory", player.user_id] : null,
    () => getUserBlitzHistory(player!.user_id),
    { revalidateOnFocus: false },
  );

  // Elio-bijdragen per toernooi, voor de tooltip in de ratinggrafiek
  const { data: eloContributions } = useSWR<Contribution[]>(
    player ? ["eloContributions", player.user_id] : null,
    () => getUserEloContributions(player!.user_id),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const blitzContributions: Contribution[] = (blitzHistory ?? []).flatMap((p) =>
    p.tournament && p.rating_change != null
      ? [{ period: p.period, naam: p.tournament.naam, class_name: p.tournament.class_name, rating_change: p.rating_change }]
      : [],
  );

  // FIDE-rating: enkel voor spelers met een FIDE ID; mislukt het ophalen, dan gewoon zonder
  const { data: fideData } = useSWR<{
    fide_id: number | null;
    items: Array<{ period: string; rating: number | null }>;
  }>(
    player?.fide_id ? ["fideHistory", player.user_id] : null,
    () => getUserFideHistory(player!.user_id),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const fideHistory = (fideData?.items ?? [])
    .filter((p) => p.rating)
    .map((p) => ({ period: p.period, rating: p.rating as number }));
  const fideRating = fideHistory.at(-1)?.rating ?? null;

  // Endpoint for recent games
  const gamesEndpoint = player
    ? currentUser
      ? `spel/speler/${player.user_id}`
      : `spel/speler/${player.user_id}/public`
    : null;

  const { data: recentGamesData } = useSWR<any>(
    gamesEndpoint ? ["recentGames", gamesEndpoint] : null,
    async () => {
      if (!player) return { items: [] };
      try {
        const data = await getById(gamesEndpoint!);
        return data;
      } catch {
        return { items: [] };
      }
    },
    { revalidateOnFocus: false },
  );

  const isLoading = !player && !playerError;
  const error = playerError;

  // Always ensure array
  const recentGames: GameWithRoundAndTournament[] = Array.isArray(
    recentGamesData?.items,
  )
    ? recentGamesData.items
    : [];

  // Filter out test tournaments (Board Order)
  const filteredGames = recentGames.filter(
    (game) => !game.round?.tournament?.naam?.includes("Board Order"),
  );

  // Deduplicate games by game_id (behoud eerste match)
  const uniqueGames = Array.from(
    new Map(filteredGames.map((game) => [game.game_id, game])).values(),
  ) as GameWithRoundAndTournament[];

  // Filter: only games with results (played games), last 2 years so custom range has data
  const twoYearsAgo = new Date();
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

  const playedGamesWithResults = uniqueGames.filter((game) => {
    const result =
      normalizedResultForDisplay(
        game.result?.trim() ?? null,
        game.uitgestelde_datum,
      ) ?? "";
    if (
      !result ||
      result === "..." ||
      result.toLowerCase() === "uitgesteld" ||
      result === "not_played"
    ) {
      return false;
    }
    if (game.round?.ronde_datum) {
      const gameDate = new Date(game.round.ronde_datum);
      return gameDate >= twoYearsAgo;
    }
    return false;
  });

  // Onderlinge resultaten: alle gespeelde partijen, zonder tijdslimiet
  const allPlayedGames = uniqueGames.filter((game) => {
    const result =
      normalizedResultForDisplay(
        game.result?.trim() ?? null,
        game.uitgestelde_datum,
      ) ?? "";
    return (
      !!result &&
      result !== "..." &&
      result.toLowerCase() !== "uitgesteld" &&
      result !== "not_played"
    );
  });

  const upcomingOrMakeupGames = uniqueGames.filter((game) => {
    const result =
      normalizedResultForDisplay(
        game.result?.trim() ?? null,
        game.uitgestelde_datum,
      ) ?? "";
    return (
      !result ||
      result === "..." ||
      result === "not_played" ||
      result.toLowerCase() === "uitgesteld"
    );
  });

  if (!nameParts) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <p className="text-gray-600">Speler niet gevonden.</p>
      </div>
    );
  }

  return (
    <AsyncData loading={isLoading} error={error}>
      {player && (
        <div className="mx-auto min-h-screen max-w-[1400px] px-3 py-4 md:px-4 md:py-5">
          {/*
            Desktop: raster van drie kolommen en twee rijen.
            Rij 1: spelerskaart en ratinggrafiek, even hoog.
            Rij 2: nog te spelen + recente partijen | palmares.
            Kolom 3 (beide rijen): resultaten + onderlinge resultaten.
            Recente partijen en onderlinge resultaten vullen hun kolom tot onderaan (de lijst
            scrolt erbinnen). Het palmares is zo hoog als de tabel zelf, zonder lege ruimte eronder.
            Mobiel: één lijst, volgorde via order-*.
          */}
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1.6fr)_minmax(0,0.95fr)] lg:grid-rows-[auto_1fr]">
            <div className="order-1 min-w-0 lg:order-none lg:col-start-1 lg:row-start-1">
              <PlayerHeader player={player} fideRating={fideRating} />
            </div>

            <div className="order-5 min-w-0 lg:order-none lg:col-start-2 lg:row-start-1 lg:min-h-[300px] [&>*]:h-full">
              {(eloHistory?.length ?? 0) + (blitzHistory?.length ?? 0) + fideHistory.length > 0 ? (
                <EloHistoryChart
                  history={eloHistory ?? []}
                  blitzHistory={blitzHistory ?? []}
                  fideHistory={fideHistory}
                  contributions={{ elio: eloContributions, blitz: blitzContributions }}
                  peaks={{
                    elio: player.schaakrating_max,
                    blitz: player.blitz_rating_max,
                  }}
                  overleden={player.overleden === true}
                  compact
                />
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border border-border/50 bg-surface p-4 text-sm text-muted-foreground">
                  Nog geen ratinghistoriek.
                </div>
              )}
            </div>

            <div className="contents lg:col-start-1 lg:row-start-2 lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
              <div className="order-3 min-w-0 lg:order-none">
                <UpcomingGames
                  games={upcomingOrMakeupGames}
                  playerId={player.user_id}
                  compact
                />
              </div>
              <div className="order-4 min-w-0 lg:order-none lg:relative lg:min-h-[280px] lg:flex-1">
                <div className="lg:absolute lg:inset-0">
                  <RecentGames
                    games={playedGamesWithResults}
                    playerId={player.user_id}
                    compact
                    fill
                  />
                </div>
              </div>
            </div>

            <div className="order-7 min-w-0 lg:order-none lg:col-start-2 lg:row-start-2 lg:self-start empty:hidden">
              <Palmares
                playerId={player.user_id}
                voornaam={player.voornaam}
                achternaam={player.achternaam}
                fill
              />
            </div>

            <div className="contents lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
              <div className="order-2 min-w-0 lg:order-none">
                <ResultsDonut games={allPlayedGames} playerId={player.user_id} />
              </div>
              <div className="order-6 min-w-0 lg:order-none lg:relative lg:min-h-[320px] lg:flex-1 has-[>div:empty]:hidden">
                <div className="lg:absolute lg:inset-0">
                  <HeadToHead
                    games={allPlayedGames}
                    playerId={player.user_id}
                    fill
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AsyncData>
  );
}
