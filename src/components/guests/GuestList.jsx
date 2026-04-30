import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { useGuests } from '@/hooks/useGuests'

const STATUS_STYLES = {
  confirmed:  'bg-green-100 text-green-700',
  declined:   'bg-red-100 text-red-700',
  requested:  'bg-amber-100 text-amber-700',
  waitlisted: 'bg-purple-100 text-purple-700',
  checked_in: 'bg-blue-100 text-blue-700',
}

const STATUS_LABELS = {
  confirmed:  'Confirmed',
  declined:   'Declined',
  requested:  'Requested',
  waitlisted: 'Waitlisted',
  checked_in: 'Checked In',
}

// eslint-disable-next-line react-refresh/only-export-components
export function exportGuestListCSV(guests) {
  const header = ['Name', 'Email', 'RSVP Status', 'Checked In At']
  const rows = guests.map((g) => [
    g.profiles?.full_name ?? '',
    g.profiles?.email ?? '',
    g.status,
    g.checked_in_at ? format(new Date(g.checked_in_at), 'dd MMM yyyy HH:mm') : '',
  ])

  const csvContent = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'guest-list.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export default function GuestList({ eventId }) {
  const { fetchGuestsByEvent, checkInGuest, approveRSVP, rejectRSVP } = useGuests()
  const [guests, setGuests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [processing, setProcessing] = useState(null)  // rsvpId being actioned

  useEffect(() => {
    if (!eventId) return
    fetchGuestsByEvent(eventId).then(({ data, error: fetchErr }) => {
      if (fetchErr) setError(fetchErr.message)
      else setGuests(data ?? [])
      setLoading(false)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  function updateGuestStatus(rsvpId, status, extra = {}) {
    setGuests((prev) =>
      prev.map((g) => (g.id === rsvpId ? { ...g, status, ...extra } : g)),
    )
  }

  async function handleCheckIn(rsvpId) {
    setProcessing(rsvpId)
    const { data, error: checkErr } = await checkInGuest(rsvpId)
    setProcessing(null)
    if (checkErr) { setError(checkErr.message); return }
    updateGuestStatus(rsvpId, 'checked_in', { checked_in_at: data?.checked_in_at ?? new Date().toISOString() })
  }

  async function handleApprove(rsvpId) {
    setProcessing(rsvpId)
    const { error: appErr } = await approveRSVP(rsvpId)
    setProcessing(null)
    if (appErr) { setError(appErr.message); return }
    updateGuestStatus(rsvpId, 'confirmed')
  }

  async function handleReject(rsvpId) {
    setProcessing(rsvpId)
    const { error: rejErr } = await rejectRSVP(rsvpId)
    setProcessing(null)
    if (rejErr) { setError(rejErr.message); return }
    updateGuestStatus(rsvpId, 'declined')
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 bg-gray-100 rounded" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <p role="alert" className="text-sm text-red-600">
        Failed to load guests: {error}
      </p>
    )
  }

  if (guests.length === 0) {
    return (
      <p className="text-sm text-gray-500 text-center py-8">
        No guests have requested to join yet.
      </p>
    )
  }

  // split into sections so pending requests are obvious at the top
  const pending    = guests.filter((g) => g.status === 'requested')
  const confirmed  = guests.filter((g) => g.status === 'confirmed' || g.status === 'checked_in')
  const waitlisted = guests.filter((g) => g.status === 'waitlisted')
  const declined   = guests.filter((g) => g.status === 'declined')

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => exportGuestListCSV(guests)}
          className="rounded-md bg-white border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          Export CSV
        </button>
      </div>

      {pending.length > 0 && (
        <GuestSection
          title={`Join Requests (${pending.length})`}
          guests={pending}
          processing={processing}
          onCheckIn={handleCheckIn}
          onApprove={handleApprove}
          onReject={handleReject}
          highlight
        />
      )}

      {confirmed.length > 0 && (
        <GuestSection
          title={`Confirmed (${confirmed.length})`}
          guests={confirmed}
          processing={processing}
          onCheckIn={handleCheckIn}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}

      {waitlisted.length > 0 && (
        <GuestSection
          title={`Waitlist (${waitlisted.length})`}
          guests={waitlisted}
          processing={processing}
          onCheckIn={handleCheckIn}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}

      {declined.length > 0 && (
        <GuestSection
          title={`Declined (${declined.length})`}
          guests={declined}
          processing={processing}
          onCheckIn={handleCheckIn}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  )
}

function GuestSection({ title, guests, processing, onCheckIn, onApprove, onReject, highlight }) {
  return (
    <div>
      <h3 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${highlight ? 'text-amber-700' : 'text-gray-500'}`}>
        {title}
      </h3>
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table
          data-testid="guest-list-table"
          className="min-w-full divide-y divide-gray-200 text-sm"
        >
          <thead className="bg-gray-50">
            <tr>
              {['Name', 'Email', 'Status', 'Checked In At', 'Actions'].map((col) => (
                <th
                  key={col}
                  scope="col"
                  className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 bg-white">
            {guests.map((guest) => {
              const isPending    = guest.status === 'requested'
              const canCheckIn   = guest.status === 'confirmed'
              const isProcessing = processing === guest.id

              return (
                <tr key={guest.id} className={`hover:bg-gray-50 ${highlight ? 'bg-amber-50/30' : ''}`}>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {guest.profiles?.full_name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {guest.profiles?.email ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[guest.status] ?? 'bg-gray-100 text-gray-600'}`}
                    >
                      {STATUS_LABELS[guest.status] ?? guest.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {guest.checked_in_at
                      ? format(new Date(guest.checked_in_at), 'dd MMM yyyy, HH:mm')
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isPending && (
                        <>
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => onApprove(guest.id)}
                            aria-label={`Approve ${guest.profiles?.full_name ?? 'guest'}`}
                            className="rounded-md bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-green-500"
                          >
                            {isProcessing ? '…' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => onReject(guest.id)}
                            aria-label={`Reject ${guest.profiles?.full_name ?? 'guest'}`}
                            className="rounded-md bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-400"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {canCheckIn && (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => onCheckIn(guest.id)}
                          aria-label={`Check in ${guest.profiles?.full_name ?? 'guest'}`}
                          className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {isProcessing ? 'Checking in…' : 'Check In'}
                        </button>
                      )}
                      {!isPending && !canCheckIn && (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
