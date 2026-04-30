import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { format } from 'date-fns'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'
import { useGuests } from '@/hooks/useGuests'
import Spinner from '@/components/ui/Spinner'

export default function GuestCheckInPage() {
  const { token } = useParams()
  const { user } = useAuthStore()
  const { checkInGuest } = useGuests()

  const [event, setEvent] = useState(null)
  const [status, setStatus] = useState('loading')  // loading | invalid | ready | checking | success | no-rsvp | error
  const [message, setMessage] = useState(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!token) { setStatus('invalid'); return }

    supabase
      .from('events')
      .select('id, title, start_time, end_time, location')
      .eq('qr_token', token)
      .single()
      .then(({ data, error }) => {
        if (error || !data) { setStatus('invalid'); return }
        setEvent(data)

        if (!user) { setStatus('ready'); return }

        // user is logged in — auto-attempt check-in
        setStatus('checking')
        supabase
          .from('rsvps')
          .select('id, status')
          .eq('event_id', data.id)
          .eq('guest_id', user.id)
          .maybeSingle()
          .then(({ data: rsvp, error: rsvpErr }) => {
            if (rsvpErr) { setStatus('error'); setMessage(rsvpErr.message); return }
            if (!rsvp || rsvp.status !== 'confirmed') { setStatus('no-rsvp'); return }

            checkInGuest(rsvp.id).then(({ error: checkErr }) => {
              if (checkErr) { setStatus('error'); setMessage(checkErr.message); return }
              setStatus('success')
            })
          })
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.id])

  if (status === 'loading' || status === 'checking') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Spinner size="lg" />
        <p className="text-sm text-gray-500">
          {status === 'checking' ? 'Checking you in…' : 'Loading event…'}
        </p>
      </div>
    )
  }

  if (status === 'invalid') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <p className="text-5xl" aria-hidden="true">❌</p>
        <h1 className="text-2xl font-bold text-gray-900">Invalid QR Code</h1>
        <p className="text-sm text-gray-500">
          This QR code doesn't match any event. Please ask the host for a valid code.
        </p>
        <Link
          to="/"
          className="mt-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          Back to home
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white shadow-md p-8 space-y-6 text-center">

        {/* Event info — always shown once the event is found */}
        {event && (
          <div className="space-y-1">
            <p className="text-3xl" aria-hidden="true">🎟️</p>
            <h1 className="text-xl font-bold text-gray-900">{event.title}</h1>
            <p className="text-sm text-gray-500">
              {format(new Date(event.start_time), 'dd MMM yyyy, HH:mm')}
            </p>
            {event.location && (
              <p className="text-sm text-gray-400">📍 {event.location}</p>
            )}
          </div>
        )}

        <hr className="border-gray-100" />

        {/* Status panel */}
        {status === 'ready' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">Sign in to complete your check-in.</p>
            <Link
              to={`/login?redirect=/checkin/${token}`}
              className="inline-block w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Sign in to check in
            </Link>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-2">
            <p className="text-4xl" aria-hidden="true">✅</p>
            <p className="text-lg font-semibold text-green-700">You are checked in!</p>
            <p className="text-sm text-gray-500">Enjoy the event 🎉</p>
          </div>
        )}

        {status === 'no-rsvp' && (
          <div className="space-y-2">
            <p className="text-4xl" aria-hidden="true">⚠️</p>
            <p className="text-lg font-semibold text-amber-700">No confirmed RSVP found</p>
            <p className="text-sm text-gray-500">
              Your RSVP must be confirmed before you can check in. Please contact the host.
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-2" role="alert">
            <p className="text-4xl" aria-hidden="true">❌</p>
            <p className="text-lg font-semibold text-red-700">Check-in failed</p>
            <p className="text-sm text-gray-500">{message ?? 'An unexpected error occurred.'}</p>
          </div>
        )}
      </div>
    </div>
  )
}
