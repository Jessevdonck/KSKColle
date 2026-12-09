'use client'

import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const STORAGE_KEY = 'kskcolle-theme'

// Runs in <head> before first paint, so a dark-mode visitor never sees a white flash.
export const themeInitScript = `(function(){try{if(localStorage.getItem('${STORAGE_KEY}')==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})()`

function readTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export default function useTheme() {
  const [theme, setThemeState] = useState<Theme>('light')

  useEffect(() => {
    setThemeState(readTheme())
    // Keep every hook instance (and other tabs) in sync
    const onChange = () => setThemeState(readTheme())
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return
      document.documentElement.classList.toggle('dark', e.newValue === 'dark')
      onChange()
    }
    window.addEventListener('kskcolle-theme-change', onChange)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('kskcolle-theme-change', onChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const setTheme = useCallback((next: Theme) => {
    document.documentElement.classList.toggle('dark', next === 'dark')
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* private mode: just don't persist */
    }
    window.dispatchEvent(new Event('kskcolle-theme-change'))
  }, [])

  return { theme, setTheme, toggleTheme: () => setTheme(readTheme() === 'dark' ? 'light' : 'dark') }
}
