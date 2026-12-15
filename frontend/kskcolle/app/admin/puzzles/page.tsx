"use client"

import PrivateRoute from "../../components/PrivateRoute"
import PuzzleCreator from "./components/PuzzleCreator"

export default function PuzzleCreationPage() {
  return (
    <PrivateRoute>
      <div className="mx-auto max-w-4xl px-4 py-4">
        <PuzzleCreator />
      </div>
    </PrivateRoute>
  )
}
