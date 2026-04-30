import EventCard from '@/components/events/EventCard'

function SkeletonCard() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden animate-pulse">
      <div className="h-40 bg-gray-200" />
      <div className="p-4 space-y-3">
        <div className="h-4 bg-gray-200 rounded w-3/4" />
        <div className="h-3 bg-gray-200 rounded w-1/2" />
        <div className="h-3 bg-gray-200 rounded w-1/3" />
      </div>
    </div>
  )
}

export default function EventList({ events = [], loading, rsvpMap = {}, emptyMessage = 'No events found.' }) {
  if (loading) {
    return (
      <div
        data-testid="event-list"
        role="status"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        aria-busy="true"
        aria-label="Loading events"
      >
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <div data-testid="event-list" className="flex justify-center py-16">
        <p className="text-gray-500 text-sm">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div
      data-testid="event-list"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
    >
      {events.map((event) => (
        <EventCard key={event.id} event={event} myRsvpStatus={rsvpMap[event.id] ?? null} />
      ))}
    </div>
  )
}
