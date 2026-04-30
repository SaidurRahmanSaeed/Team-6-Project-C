import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useEvents } from '@/hooks/useEvents'
import { useRSVP } from '@/hooks/useRSVP'
import EventList from '@/components/events/EventList'
import useAuthStore from '@/store/authStore'

const FEATURES = [
  {
    icon: '📷',
    title: 'QR Check-in',
    body: 'Generate a unique QR code per event. Guests scan on arrival for instant check-in — no paper lists.',
  },
  {
    icon: '✅',
    title: 'RSVP Tracking',
    body: "Accept, decline, or waitlist guests in real time. See who's confirmed at a glance.",
  },
  {
    icon: '📧',
    title: 'Email Notifications',
    body: 'Automatic confirmation emails to guests and instant alerts to hosts when RSVPs come in.',
  },
]

export default function LandingPage() {
  const { fetchEvents } = useEvents()
  const { fetchMyRSVPs } = useRSVP()
  const { user, profile } = useAuthStore()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [rsvpMap, setRsvpMap] = useState({})

  useEffect(() => {
    fetchEvents().then(({ data }) => {
      setEvents((data ?? []).slice(0, 6))
      setLoading(false)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // fetch all the user's RSVPs so event cards can show the attending badge
  useEffect(() => {
    if (!user) return
    fetchMyRSVPs().then(({ data }) => {
      const map = {}
      for (const r of data) map[r.event_id] = r.status
      setRsvpMap(map)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  return (
    <div className="space-y-20">

      {/* ===== Hero ===== */}
      <section className="text-center py-16 sm:py-24 space-y-6">
        <p className="inline-block rounded-full bg-indigo-50 px-4 py-1 text-sm font-medium text-indigo-700">
          Free for students &amp; small teams
        </p>
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-gray-900 leading-tight">
          Effortless{' '}
          <span className="text-indigo-600">Event Management</span>
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-gray-500">
          Create events, track RSVPs, generate QR check-in codes, and keep guests
          informed — all in one place.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
          {user ? (
            profile?.role === 'host' && (
              <Link
                to="/events/new"
                className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                Create Event
              </Link>
            )
          ) : (
            <Link
              to="/register?role=host"
              className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Create an Event
            </Link>
          )}
          <Link
            to="/events"
            className="rounded-lg bg-white border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Find Events
          </Link>
        </div>
      </section>

      {/* ===== Features ===== */}
      <section aria-labelledby="features-heading">
        <h2
          id="features-heading"
          className="text-2xl font-bold text-gray-900 text-center mb-10"
        >
          Everything you need to run a great event
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {FEATURES.map(({ icon, title, body }) => (
            <div
              key={title}
              className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-3"
            >
              <span className="text-3xl" aria-hidden="true">{icon}</span>
              <h3 className="font-semibold text-gray-900">{title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== Recent Events ===== */}
      <section aria-labelledby="events-heading">
        <div className="flex items-center justify-between mb-6">
          <h2 id="events-heading" className="text-2xl font-bold text-gray-900">
            Upcoming Events
          </h2>
          <Link
            to="/events"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-800 focus:outline-none focus:underline"
          >
            View all →
          </Link>
        </div>
        <EventList
          events={events}
          loading={loading}
          rsvpMap={rsvpMap}
          emptyMessage="No upcoming events yet — be the first to create one!"
        />
      </section>

    </div>
  )
}
