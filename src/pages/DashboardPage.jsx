import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'
import { useEvents } from '@/hooks/useEvents'
import EventList from '@/components/events/EventList'

const TABS = ['Upcoming', 'Past', 'Drafts']

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-3xl font-bold text-gray-900">{value}</p>
    </div>
  )
}

// attendance row for each past event
function AttendanceRow({ event, stats }) {
  const attended   = stats?.checked_in  ?? 0
  const confirmed  = stats?.confirmed   ?? 0
  const noShows    = confirmed  // confirmed-but-not-checked-in are the no-shows
  const totalConfirmedOrCheckedIn = attended + confirmed
  const util = event.capacity > 0
    ? Math.round((attended / event.capacity) * 100)
    : 0

  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3 text-sm max-w-[200px] truncate">
        <Link
          to={`/events/${event.id}`}
          className="font-medium text-indigo-600 hover:text-indigo-800 hover:underline focus:outline-none focus:underline"
        >
          {event.title}
        </Link>
      </td>
      <td className="px-4 py-3 text-sm text-gray-600 text-right tabular-nums">
        {attended}
      </td>
      <td className="px-4 py-3 text-sm text-gray-600 text-right tabular-nums">
        {noShows}
      </td>
      <td className="px-4 py-3 text-right">
        <span className={[
          'text-sm font-semibold tabular-nums',
          util >= 80 ? 'text-green-700' : util >= 50 ? 'text-amber-700' : 'text-gray-500',
        ].join(' ')}>
          {util}%
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-gray-400 text-right tabular-nums">
        {event.capacity}
      </td>
    </tr>
  )
}

export default function DashboardPage() {
  const { profile } = useAuthStore()
  const { fetchHostEvents, cancelEvent, deleteEvent, publishEvent } = useEvents()
  const navigate = useNavigate()

  const [allEvents, setAllEvents]       = useState([])
  const [loading, setLoading]           = useState(true)
  const [activeTab, setActiveTab]       = useState('Upcoming')
  const [actionError, setActionError]   = useState(null)
  const [pastStats, setPastStats]       = useState({}) // eventId → { checked_in, confirmed }

  useEffect(() => {
    if (!profile?.id) return
    fetchHostEvents(profile.id).then(({ data, error }) => {
      if (error) {
        setActionError(error.message)
      } else {
        setAllEvents(data ?? [])
      }
      setLoading(false)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id])

  // when we switch to the Past tab, load per-status RSVP counts for past events
  useEffect(() => {
    if (activeTab !== 'Past' || past.length === 0) return

    const ids = past.map((e) => e.id)
    supabase
      .from('rsvps')
      .select('event_id, status')
      .in('event_id', ids)
      .in('status', ['confirmed', 'checked_in'])
      .then(({ data }) => {
        const stats = {}
        for (const row of data ?? []) {
          if (!stats[row.event_id]) stats[row.event_id] = { confirmed: 0, checked_in: 0 }
          stats[row.event_id][row.status] = (stats[row.event_id][row.status] ?? 0) + 1
        }
        setPastStats(stats)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, allEvents])

  const now = new Date()

  const upcoming = allEvents.filter(
    (e) => e.status === 'published' && new Date(e.start_time) >= now,
  )
  const past = allEvents.filter(
    (e) => e.status !== 'draft' && new Date(e.end_time) < now,
  )
  const drafts = allEvents.filter((e) => e.status === 'draft')

  const confirmedRSVPs = allEvents.reduce(
    (sum, e) => sum + (e.rsvps?.[0]?.count ?? 0),
    0,
  )
  const totalCapacity = allEvents.reduce((sum, e) => sum + (e.capacity ?? 0), 0)
  const utilisationPct =
    totalCapacity > 0 ? Math.round((confirmedRSVPs / totalCapacity) * 100) : 0

  const visibleEvents =
    activeTab === 'Upcoming' ? upcoming
    : activeTab === 'Past'   ? past
    :                          drafts

  async function handleCancel(eventId) {
    if (!window.confirm('Cancel this event? All confirmed guests will be notified by email.')) return
    const { error } = await cancelEvent(eventId)
    if (error) { setActionError(error.message); return }
    setAllEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, status: 'cancelled' } : e)),
    )
  }

  async function handlePublish(eventId) {
    const { error } = await publishEvent(eventId)
    if (error) { setActionError(error.message); return }
    setAllEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, status: 'published' } : e)),
    )
  }

  return (
    <div className="space-y-8">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome, {profile?.full_name ?? 'Host'} 👋
          </h1>
          <p className="text-sm text-gray-500 mt-1">Here's what's happening with your events.</p>
        </div>
        <Link
          to="/events/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 self-start sm:self-auto"
        >
          <span aria-hidden="true">+</span> Create New Event
        </Link>
      </div>

      {actionError && (
        <div role="alert" className="rounded-md bg-red-50 border border-red-300 p-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Total Events"     value={allEvents.length} />
        <StatCard label="Total RSVPs"      value={confirmedRSVPs} />
        <StatCard label="Upcoming"         value={upcoming.length} />
        <StatCard label="Capacity Used"    value={`${utilisationPct}%`} />
      </div>

      {/* Tabs */}
      <div>
        <div
          role="tablist"
          aria-label="Event categories"
          className="flex gap-1 border-b border-gray-200"
        >
          {TABS.map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={[
                'px-4 py-2.5 text-sm font-medium rounded-t-md transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500',
                activeTab === tab
                  ? 'border-b-2 border-indigo-600 text-indigo-600'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50',
              ].join(' ')}
            >
              {tab}
            </button>
          ))}
        </div>

        <div role="tabpanel" data-loading={loading ? 'true' : 'false'} className="pt-6">
          {loading ? (
            <EventList loading events={[]} />
          ) : activeTab === 'Past' && past.length > 0 ? (
            /* attendance summary table for past events */
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-gray-700">Attendance Summary</h2>
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Event', 'Attended', 'No-shows', 'Utilisation', 'Capacity'].map((h) => (
                        <th
                          key={h}
                          scope="col"
                          className={[
                            'px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide',
                            h === 'Event' ? 'text-left' : 'text-right',
                          ].join(' ')}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {past.map((event) => (
                      <AttendanceRow key={event.id} event={event} stats={pastStats[event.id]} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : visibleEvents.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-12">
              No {activeTab.toLowerCase()} events.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleEvents.map((event) => (
                <div key={event.id} className="space-y-2">
                  <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <div className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-gray-900 text-sm leading-snug truncate">
                          {event.title}
                        </h3>
                        <span className={[
                          'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium capitalize',
                          event.status === 'published' ? 'bg-green-100 text-green-700'
                          : event.status === 'draft'   ? 'bg-gray-100 text-gray-600'
                          :                              'bg-red-100 text-red-700',
                        ].join(' ')}>
                          {event.status}
                        </span>
                      </div>
                      {event.location && (
                        <p className="text-xs text-gray-400 truncate">📍 {event.location}</p>
                      )}
                    </div>

                    <div className="border-t border-gray-100 px-4 py-2 flex gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/events/${event.id}`)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-800 focus:outline-none focus:underline"
                      >
                        View Guests
                      </button>
                      <span className="text-gray-200 select-none">|</span>
                      <button
                        type="button"
                        onClick={() => navigate(`/events/${event.id}/edit`)}
                        className="text-xs font-medium text-gray-600 hover:text-gray-900 focus:outline-none focus:underline"
                      >
                        Edit
                      </button>
                      {event.status === 'draft' && (
                        <>
                          <span className="text-gray-200 select-none">|</span>
                          <button
                            type="button"
                            data-testid="publish-event-btn"
                            onClick={() => handlePublish(event.id)}
                            className="text-xs font-medium text-green-600 hover:text-green-800 focus:outline-none focus:underline"
                          >
                            Publish
                          </button>
                        </>
                      )}
                      {event.status !== 'cancelled' && (
                        <>
                          <span className="text-gray-200 select-none">|</span>
                          <button
                            type="button"
                            onClick={() => handleCancel(event.id)}
                            className="text-xs font-medium text-red-500 hover:text-red-700 focus:outline-none focus:underline"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
