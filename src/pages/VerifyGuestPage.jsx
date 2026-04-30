import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { format, isPast } from 'date-fns'
import useAuthStore from '@/store/authStore'
import { useGuests } from '@/hooks/useGuests'
import Spinner from '@/components/ui/Spinner'

function VerificationBadge({ variant, title, subtitle }) {
  const styles = {
    valid:      { bg: 'bg-green-50 border-green-200',  icon: '✅', text: 'text-green-700' },
    checked_in: { bg: 'bg-amber-50 border-amber-200',  icon: '⚠️', text: 'text-amber-700' },
    invalid:    { bg: 'bg-red-50 border-red-200',      icon: '❌', text: 'text-red-700'   },
    expired:    { bg: 'bg-gray-50 border-gray-200',    icon: '⏰', text: 'text-gray-600'  },
    no_rsvp:    { bg: 'bg-red-50 border-red-200',      icon: '🚫', text: 'text-red-700'   },
  }
  const s = styles[variant] ?? styles.invalid

  return (
    <div className={`rounded-xl border ${s.bg} px-5 py-4 text-center space-y-1`}>
      <p className="text-3xl" aria-hidden="true">{s.icon}</p>
      <p className={`text-base font-bold ${s.text}`}>{title}</p>
      {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
    </div>
  )
}

export default function VerifyGuestPage() {
  const { rsvpId } = useParams()
  const { user } = useAuthStore()
  const { fetchRSVPById, checkInGuest } = useGuests()

  const [rsvp, setRsvp] = useState(null)
  const [pageStatus, setPageStatus] = useState('loading')  // loading | ready | invalid
  const [checkingIn, setCheckingIn] = useState(false)
  const [checkInError, setCheckInError] = useState(null)

  useEffect(() => {
    if (!rsvpId) { setPageStatus('invalid'); return }

    fetchRSVPById(rsvpId).then(({ data, error }) => {
      if (error || !data) { setPageStatus('invalid'); return }
      setRsvp(data)
      setPageStatus('ready')
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rsvpId])

  async function handleCheckIn() {
    setCheckingIn(true)
    setCheckInError(null)
    const { data, error } = await checkInGuest(rsvpId)
    setCheckingIn(false)
    if (error) {
      setCheckInError(error.message)
      return
    }
    setRsvp((prev) => ({
      ...prev,
      status: 'checked_in',
      checked_in_at: data?.checked_in_at ?? new Date().toISOString(),
    }))
  }

  if (pageStatus === 'loading') {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    )
  }

  if (pageStatus === 'invalid') {
    return (
      <div className="max-w-md mx-auto space-y-6 py-12 text-center">
        <VerificationBadge variant="invalid" title="Invalid QR Code" subtitle="This QR code doesn't match any RSVP." />
        <Link
          to="/scanner"
          className="inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          Back to Scanner
        </Link>
      </div>
    )
  }

  const event   = rsvp.events
  const guest   = rsvp.profiles
  const isExpired = event?.end_time ? isPast(new Date(event.end_time)) : false

  // verification status derived from rsvp state
  let badge
  if (isExpired) {
    badge = <VerificationBadge variant="expired" title="Event Has Ended" subtitle="This QR code is no longer valid." />
  } else if (rsvp.status === 'checked_in') {
    badge = (
      <VerificationBadge
        variant="checked_in"
        title="Already Checked In"
        subtitle={rsvp.checked_in_at ? `Checked in at ${format(new Date(rsvp.checked_in_at), 'HH:mm, dd MMM yyyy')}` : undefined}
      />
    )
  } else if (rsvp.status === 'confirmed') {
    badge = <VerificationBadge variant="valid" title="Valid Ticket" subtitle="Guest has a confirmed RSVP." />
  } else {
    badge = (
      <VerificationBadge
        variant="no_rsvp"
        title="Not Authorised"
        subtitle={`RSVP status is "${rsvp.status}" — only confirmed guests may enter.`}
      />
    )
  }

  return (
    <div className="max-w-md mx-auto space-y-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Guest Verification</h1>
        <Link
          to="/scanner"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-800 focus:outline-none focus:underline"
        >
          ← Scan another
        </Link>
      </div>

      {/* Verification badge */}
      {badge}

      {/* Guest info card */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm divide-y divide-gray-100">
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">Guest</p>
          <p className="text-lg font-bold text-gray-900">{guest?.full_name ?? '—'}</p>
          <p className="text-sm text-gray-500">{guest?.email ?? '—'}</p>
        </div>

        <div className="px-5 py-4 space-y-1">
          <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">Event</p>
          <p className="text-base font-semibold text-gray-900">{event?.title ?? '—'}</p>
          {event?.start_time && (
            <p className="text-sm text-gray-500">
              📅 {format(new Date(event.start_time), 'dd MMM yyyy, HH:mm')}
              {event.end_time && ` → ${format(new Date(event.end_time), 'HH:mm')}`}
            </p>
          )}
          {event?.location && (
            <p className="text-sm text-gray-500">📍 {event.location}</p>
          )}
        </div>

        <div className="px-5 py-4">
          <p className="text-xs text-gray-400 uppercase tracking-wide font-medium mb-1">RSVP Status</p>
          <span className={[
            'inline-block rounded-full px-3 py-0.5 text-xs font-semibold',
            rsvp.status === 'confirmed'  ? 'bg-green-100 text-green-700' :
            rsvp.status === 'checked_in' ? 'bg-blue-100 text-blue-700'  :
            rsvp.status === 'declined'   ? 'bg-red-100 text-red-700'    :
            'bg-amber-100 text-amber-700',
          ].join(' ')}>
            {rsvp.status === 'confirmed'  ? 'Accepted'    :
             rsvp.status === 'checked_in' ? 'Checked In'  :
             rsvp.status === 'declined'   ? 'Declined'    : 'Pending'}
          </span>
        </div>
      </div>

      {/* Check-in action — only for confirmed, non-expired */}
      {rsvp.status === 'confirmed' && !isExpired && (
        <div className="space-y-2">
          {checkInError && (
            <p role="alert" className="text-sm text-red-600">{checkInError}</p>
          )}
          <button
            type="button"
            disabled={checkingIn}
            onClick={handleCheckIn}
            className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            {checkingIn ? 'Checking in…' : 'Mark as Checked In'}
          </button>
        </div>
      )}

      {/* Duplicate scan warning */}
      {rsvp.status === 'checked_in' && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          This guest has already been checked in. Do not allow entry if it is a different person.
        </div>
      )}
    </div>
  )
}
