"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// Na een foute zet blijft die even op het bord staan (met een rood kruis) en is het bord
// zolang geblokkeerd; daarna wordt teruggezet. Zo kun je geen zetten spammen.
export const FOUT_PAUZE_MS = 1000

export type PuzzelAfkoeling = {
  actief: boolean
  fout: () => void
}

export function usePuzzelAfkoeling(): PuzzelAfkoeling {
  const [actief, setActief] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const fout = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setActief(true)
    timerRef.current = setTimeout(() => setActief(false), FOUT_PAUZE_MS)
  }, [])

  return { actief, fout }
}
