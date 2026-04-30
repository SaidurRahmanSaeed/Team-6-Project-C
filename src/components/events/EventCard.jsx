import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import EventCapacityBadge from '@/components/events/EventCapacityBadge'

const STATUS_STYLES = {
  published: 'bg-green-100 text-green-800',
  draft:     'bg-gray-100 text-gray-700',
  cancelled: 'bg-red-100 text-red-700',
}

const ATTENDING = new Set(['confirmed', 'checked_in'])

const RSVP_BADGE = {
  requested:  { label: 'Requested',   classes: 'bg-amber-500'  },
  waitlisted: { label: 'Waitlisted',  classes: 'bg-purple-500' },
  confirmed:  { label: 'Going',       classes: 'bg-green-500'  },
  checked_in: { label: 'Checked in',  classes: 'bg-blue-500'   },
}

export default function EventCard({ event, myRsvpStatus = null }) {
  const confirmedCount = event.rsvps?.[0]?.count ?? 0
  const formattedStart = format(new Date(event.start_time), 'dd MMM yyyy, HH:mm')
  const isAttending    = ATTENDING.has(myRsvpStatus)
  const rsvpBadge      = RSVP_BADGE[myRsvpStatus] ?? null

  return (
    <Link
      to={`/events/${event.id}`}
      data-testid="event-card"
      className="block rounded-xl border border-gray-200 bg-white shadow-sm hover:shadow-md transition-shadow overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500"
      aria-label={`${event.title}${rsvpBadge ? ` — ${rsvpBadge.label}` : ''}`}
    >
      {/* image / placeholder — relative so the RSVP badge can sit on top */}
      <div className="relative h-40 w-full">
        {event.cover_image_url ? (
          <img
            src={event.cover_image_url}
            alt={`Cover for ${event.title}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-indigo-50 flex items-center justify-center">
            <span className="text-4xl" aria-hidden="true">📅</span>
          </div>
        )}

        {/* RSVP status badge — top-left corner of the image */}
        {rsvpBadge && (
          <span
            aria-hidden="true"
            className={`absolute top-2 left-2 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow-md ${rsvpBadge.classes}`}
          >
            {isAttending && (
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            )}
            {rsvpBadge.label}
          </span>
        )}
      </div>

      <div className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-gray-900 leading-snug line-clamp-2">
            {event.title}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[event.status] ?? 'bg-gray-100 text-gray-700'}`}
          >
            {event.status}
          </span>
        </div>

        {event.location && (
          <p className="text-xs text-gray-500 truncate">📍 {event.location}</p>
        )}

        <p className="text-xs text-gray-500">🕐 {formattedStart}</p>

        <div className="flex items-center justify-between gap-2">
          <EventCapacityBadge confirmed={confirmedCount} capacity={event.capacity} />

          {rsvpBadge && (
            <span className={`text-xs font-medium ${isAttending ? 'text-green-600' : myRsvpStatus === 'waitlisted' ? 'text-purple-600' : 'text-amber-600'}`}>
              {isAttending ? `✓ ${rsvpBadge.label}` : rsvpBadge.label}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
