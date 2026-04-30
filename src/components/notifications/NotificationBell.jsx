import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'
import { format } from 'date-fns'

const STATUS_LABEL = {
  confirmed:  'accepted',
  declined:   'declined',
  pending:    'marked as maybe',
  checked_in: 'checked in',
}

export default function NotificationBell() {
  const { user, profile } = useAuthStore()
  const [unread, setUnread] = useState(0)
  const [notifications, setNotifications] = useState([])
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    // only hosts get realtime RSVP notifications
    if (!user || profile?.role !== 'host') return

    // no row-level filter in the subscription string — RLS on the rsvps table
    // already restricts payloads to RSVPs on events owned by this host
    const channel = supabase
      .channel(`rsvp_notifications_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'rsvps',
        },
        (payload) => {
          const rsvp = payload.new
          setUnread((n) => n + 1)
          setNotifications((prev) => [
            {
              id: rsvp.id,
              guestId: rsvp.guest_id,
              eventId: rsvp.event_id,
              status: rsvp.status,
              time: rsvp.created_at ?? new Date().toISOString(),
            },
            ...prev.slice(0, 19), // keep at most 20 entries
          ])
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  // re-subscribe if user changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.role])

  // close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function handleOpen() {
    setOpen((prev) => {
      if (!prev) setUnread(0)   // mark all read when opening
      return !prev
    })
  }

  if (!user || profile?.role !== 'host') return null

  return (
    <div ref={dropdownRef} className="relative" data-testid="notification-bell">
      <button
        type="button"
        aria-label={unread > 0 ? `${unread} unread notifications` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={handleOpen}
        className="relative rounded-md p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <svg
          aria-hidden="true"
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[1.1rem] h-[1.1rem] rounded-full bg-red-500 text-white text-[10px] font-bold px-1"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2 w-80 rounded-xl border border-gray-200 bg-white shadow-lg z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="text-sm font-semibold text-gray-900">Notifications</p>
          </div>

          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-400">
              No new notifications
            </p>
          ) : (
            <ul className="max-h-72 overflow-y-auto divide-y divide-gray-50">
              {notifications.map((n) => (
                <li key={n.id} role="menuitem" className="px-4 py-3 hover:bg-gray-50">
                  <p className="text-sm text-gray-800">
                    A guest{' '}
                    <span className="font-medium">{STATUS_LABEL[n.status] ?? n.status}</span>{' '}
                    your event.
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {format(new Date(n.time), 'dd MMM yyyy, HH:mm')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
