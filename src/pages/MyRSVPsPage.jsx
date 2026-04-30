import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'
import { useRSVP } from '@/hooks/useRSVP'
import { useGuests } from '@/hooks/useGuests'
import { generateGuestQR } from '@/utils/qrCodeGenerator'
import Spinner from '@/components/ui/Spinner'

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

function RSVPQRTicket({ rsvpId, eventTitle }) {
  const [qrDataUrl, setQrDataUrl] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    generateGuestQR(rsvpId)
      .then(setQrDataUrl)
      .catch((err) => setError(err.message))
  }, [rsvpId])

  function handleDownload() {
    const a = document.createElement('a')
    a.href = qrDataUrl
    a.download = `ticket-${rsvpId}.png`
    a.click()
  }

  if (error) return <p className="text-sm text-red-600">{error}</p>

  return (
    <div className="flex flex-col items-center gap-3 py-4 border-t border-gray-100">
      <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Your entry QR code</p>
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt={`QR ticket for ${eventTitle}`}
          className="rounded-lg border border-gray-200 shadow-sm"
          width={200}
          height={200}
        />
      ) : (
        <div className="w-[200px] h-[200px] rounded-lg bg-gray-100 animate-pulse" aria-label="Generating QR code" />
      )}
      <p className="text-xs text-gray-400 text-center max-w-xs">
        Show this QR code at the venue entrance. The host will scan it to check you in.
      </p>
      {qrDataUrl && (
        <button
          type="button"
          onClick={handleDownload}
          className="rounded-md border border-gray-300 bg-white px-4 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          Download QR
        </button>
      )}
    </div>
  )
}

export default function MyRSVPsPage() {
  const { user } = useAuthStore()
  const { cancelMyRSVP } = useRSVP()
  const { promoteFromWaitlist } = useGuests()
  const [rsvps, setRsvps]           = useState([])
  const [loading, setLoading]       = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [cancelling, setCancelling] = useState(null) // rsvpId being cancelled

  useEffect(() => {
    if (!user) return
    supabase
      .from('rsvps')
      .select('id, status, responded_at, event_id, events(id, title, start_time, location)')
      .eq('guest_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setRsvps(data ?? [])
        setLoading(false)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  async function handleCancel(rsvp) {
    setCancelling(rsvp.id)
    const wasConfirmed = rsvp.status === 'confirmed'
    const { error } = await cancelMyRSVP(rsvp.id, rsvp.event_id, wasConfirmed)
    setCancelling(null)

    if (error) return

    // freeing a confirmed spot might open room for a waitlisted guest
    if (wasConfirmed) {
      promoteFromWaitlist(rsvp.event_id).catch(() => {})
    }

    setRsvps((prev) =>
      prev.map((r) => (r.id === rsvp.id ? { ...r, status: 'declined' } : r)),
    )
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">My RSVPs</h1>

      {rsvps.length === 0 ? (
        <div className="text-center py-16 space-y-3">
          <p className="text-4xl" aria-hidden="true">📭</p>
          <p className="text-gray-500 text-sm">You haven't RSVPed to any events yet.</p>
          <Link to="/" className="inline-block text-sm font-medium text-indigo-600 hover:underline">
            Browse events →
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {rsvps.map((rsvp) => {
            const ev         = rsvp.events
            const hasTicket  = rsvp.status === 'confirmed' || rsvp.status === 'checked_in'
            const canCancel  = rsvp.status === 'confirmed' || rsvp.status === 'requested' || rsvp.status === 'waitlisted'
            const isExpanded = expandedId === rsvp.id
            const isCancelling = cancelling === rsvp.id

            return (
              <li
                key={rsvp.id}
                className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden"
              >
                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <Link
                      to={`/events/${ev?.id}`}
                      className="block font-semibold text-gray-900 truncate hover:text-indigo-600 focus:outline-none focus:underline"
                    >
                      {ev?.title ?? 'Unknown event'}
                    </Link>
                    <p className="text-xs text-gray-400">
                      {ev?.start_time ? format(new Date(ev.start_time), 'dd MMM yyyy, HH:mm') : ''}
                      {ev?.location ? ` · ${ev.location}` : ''}
                    </p>
                    {rsvp.status === 'requested' && (
                      <p className="text-xs text-amber-600 mt-1">Awaiting host approval</p>
                    )}
                    {rsvp.status === 'waitlisted' && (
                      <p className="text-xs text-purple-600 mt-1">You're on the waitlist</p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[rsvp.status] ?? 'bg-gray-100 text-gray-600'}`}
                    >
                      {STATUS_LABELS[rsvp.status] ?? rsvp.status}
                    </span>

                    <div className="flex items-center gap-2">
                      {hasTicket && (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedId(isExpanded ? null : rsvp.id)}
                          className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {isExpanded ? 'Hide QR' : 'QR Ticket'}
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          disabled={isCancelling}
                          onClick={() => handleCancel(rsvp)}
                          data-testid="cancel-rsvp-btn"
                          className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-400"
                        >
                          {isCancelling ? '…' : rsvp.status === 'confirmed' ? 'Cancel spot' : rsvp.status === 'waitlisted' ? 'Leave waitlist' : 'Withdraw'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <RSVPQRTicket rsvpId={rsvp.id} eventTitle={ev?.title ?? 'Event'} />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
