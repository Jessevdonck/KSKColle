'use client'

import { useEffect, useState } from 'react'
import AdminPage from './components/AdminPage'
import PrivateRoute from '../components/PrivateRoute'

export default function Page() {
  // Auth-status zit in localStorage: pas na mount renderen om hydratieverschillen te vermijden
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-gray-200 border-t-mainAccent" />
      </div>
    )
  }

  return (
    <PrivateRoute>
      <AdminPage />
    </PrivateRoute>
  )
}
