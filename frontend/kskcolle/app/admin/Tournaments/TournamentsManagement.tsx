"use client"

import { useState } from "react"
import TournamentList from "./TournamentList"
import RoundManagement from "./rounds/RoundManagement"
import type { Toernooi } from "@/data/types"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function TournamentManagement() {
  const [selectedTournament, setSelectedTournament] = useState<Toernooi | null>(null)

  if (!selectedTournament) {
    return <TournamentList onSelectTournament={setSelectedTournament} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => setSelectedTournament(null)}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Alle toernooien
        </Button>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-gray-900">
            {selectedTournament.naam}
            {selectedTournament.class_name && (
              <span className="ml-2 text-sm font-medium text-mainAccent">{selectedTournament.class_name}</span>
            )}
          </h2>
          <p className="text-xs text-gray-600">Rondes, resultaten en inhaaldagen</p>
        </div>
      </div>
      <RoundManagement tournament={selectedTournament} />
    </div>
  )
}
