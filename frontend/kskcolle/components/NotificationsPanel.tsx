'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { mutate } from 'swr'
import { X, CheckCheck, BellOff } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { nl } from 'date-fns/locale'
import * as api from '../app/api/index.js'
import type { Notification } from '../data/notification'
import { UNREAD_NOTIFICATIONS_KEY } from './useUnreadNotifications'

// Compact notifications flyout, shown next to the "Notificaties" row in the
// profile menu (chess.com-style), instead of navigating to a separate page.
export default function NotificationsPanel() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api
      .getNotifications({ limit: 15, unread_only: false })
      .then((res) => {
        if (cancelled) return
        setNotifications(res.notifications)
        setUnreadCount(res.unread_count)
      })
      .catch((err) => console.error('Error fetching notifications:', err))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const syncBadge = () => mutate(UNREAD_NOTIFICATIONS_KEY)

  const markAsRead = async (n: Notification) => {
    if (n.is_read) return
    try {
      await api.markNotificationAsRead(n.notification_id)
      setNotifications((prev) =>
        prev.map((x) => (x.notification_id === n.notification_id ? { ...x, is_read: true } : x)),
      )
      setUnreadCount((c) => Math.max(0, c - 1))
      syncBadge()
    } catch (err) {
      console.error('Error marking notification as read:', err)
    }
  }

  const markAllAsRead = async () => {
    try {
      await api.markAllNotificationsAsRead()
      setNotifications((prev) => prev.map((x) => ({ ...x, is_read: true })))
      setUnreadCount(0)
      syncBadge()
    } catch (err) {
      console.error('Error marking all notifications as read:', err)
    }
  }

  const remove = async (n: Notification) => {
    try {
      await api.deleteNotification(n.notification_id)
      setNotifications((prev) => prev.filter((x) => x.notification_id !== n.notification_id))
      if (!n.is_read) {
        setUnreadCount((c) => Math.max(0, c - 1))
        syncBadge()
      }
    } catch (err) {
      console.error('Error deleting notification:', err)
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-100">
        <span className="text-sm font-semibold text-gray-800">Notificaties</span>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="flex items-center gap-1 text-xs font-medium text-mainAccent hover:underline"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Alles gelezen
          </button>
        )}
      </div>

      <div className="max-h-80 overflow-y-auto overscroll-contain">
        {loading ? (
          <div className="px-3 py-6 text-center text-sm text-gray-500">Laden...</div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 px-3 py-6 text-sm text-gray-500">
            <BellOff className="h-5 w-5 text-gray-400" />
            Geen notificaties
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {notifications.map((n) => (
              <li
                key={n.notification_id}
                onClick={() => markAsRead(n)}
                className={`group relative flex gap-2 px-3 py-2.5 transition-colors ${
                  n.is_read ? 'hover:bg-gray-50' : 'bg-mainAccent/5 hover:bg-mainAccent/10 cursor-pointer'
                }`}
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.is_read ? 'bg-transparent' : 'bg-red-500'}`}
                />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm leading-snug ${n.is_read ? 'text-gray-700' : 'font-semibold text-gray-900'}`}>
                    {n.title}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-600 line-clamp-3">{n.message}</p>
                  {n.link && (
                    <p className="mt-0.5 text-xs text-gray-600">
                      Om naar de partij te gaan,{' '}
                      <Link
                        href={n.link}
                        onClick={(e) => {
                          e.stopPropagation()
                          markAsRead(n)
                        }}
                        className="font-semibold text-mainAccent underline underline-offset-2 hover:text-mainAccentDark"
                      >
                        klik hier
                      </Link>
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-gray-400">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: nl })}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Notificatie verwijderen"
                  onClick={(e) => {
                    e.stopPropagation()
                    remove(n)
                  }}
                  className="h-6 w-6 shrink-0 rounded-md text-gray-400 transition-opacity hover:bg-gray-100 hover:text-red-600 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100 flex items-center justify-center"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
