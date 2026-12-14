"use client";

import { Archive, Swords } from "lucide-react";
import { PageHeader } from "@/components/ui/page"

export type MegaschaakArchiveItem = {
  tournament_id: number;
  naam: string;
  finished: boolean;
  megaschaak_deadline: string | null;
  team_count: number;
  is_current: boolean;
};

type MegaschaakHeaderProps = {
  tournamentName: string;
  archiveList: MegaschaakArchiveItem[];
  selectedArchiveId: number | null;
  currentTournamentId: number;
  onSelectArchive: (tournamentId: number) => void;
};

export default function MegaschaakHeader({
  tournamentName,
  archiveList,
  selectedArchiveId,
  currentTournamentId,
  onSelectArchive,
}: MegaschaakHeaderProps) {
  const pickerValue =
    selectedArchiveId ??
    archiveList.find((item) => item.is_current)?.tournament_id ??
    currentTournamentId;

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <PageHeader className="mb-0 min-w-0" icon={Swords} title="Megaschaak" subtitle={tournamentName} />
      {archiveList.length > 0 && (
        <div className="sm:ml-auto flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <label
            htmlFor="megaschaak-archive"
            className="text-sm font-medium text-gray-700 flex items-center gap-1.5 shrink-0"
          >
            <Archive className="h-4 w-4 text-mainAccent" />
          </label>
          <select
            id="megaschaak-archive"
            value={pickerValue}
            onChange={(e) => onSelectArchive(Number(e.target.value))}
            className="w-full sm:w-auto min-w-[12rem] rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-gray-800 shadow-sm focus:border-mainAccent focus:outline-none focus:ring-1 focus:ring-mainAccent"
          >
            {archiveList.map((item) => (
              <option key={item.tournament_id} value={item.tournament_id}>
                {item.naam}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
