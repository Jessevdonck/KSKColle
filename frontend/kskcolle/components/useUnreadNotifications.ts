'use client'

import useSWR from 'swr'
import * as api from '../app/api/index.js'

export const UNREAD_NOTIFICATIONS_KEY = 'notifications-unread-count'

// Lightweight unread counter for the navbar (avatar badge + profile menu dot).
// SWR revalidates on window focus; the notifications panel calls
// mutate(UNREAD_NOTIFICATIONS_KEY) after marking things read.
export default function useUnreadNotifications(enabled: boolean) {
  const { data } = useSWR(
    enabled ? UNREAD_NOTIFICATIONS_KEY : null,
    async () => {
      const res = await api.getNotifications({ limit: 1, unread_only: true })
      return (res?.unread_count as number) ?? 0
    },
    { refreshInterval: 2 * 60 * 1000 },
  )
  return data ?? 0
}
