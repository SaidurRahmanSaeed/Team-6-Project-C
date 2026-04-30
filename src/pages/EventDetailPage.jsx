import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { format } from 'date-fns'
import useAuthStore from '@/store/authStore'
import { useEvents } from '@/hooks/useEvents'
import { useRSVP } from '@/hooks/useRSVP'
import { useInvitations } from '@/hooks/useInvitations'
import { supabase } from '@/lib/supabaseClient'
import { hasScheduleConflict } from '@/utils/dateHelpers'
import { generateGuestQR } from '@/utils/qrCodeGenerator'
import EventCapacityBadge from '@/components/events/EventCapacityBadge'
import RSVPForm from '@/components/guests/RSVPForm'
import GuestList from '@/components/guests/GuestList'
import InviteGuestsModal from '@/components/guests/InviteGuestsModal'
import QRCodeDisplay from '@/components/qr/QRCodeDisplay'
import Spinner from '@/components/ui/Spinner'

export default function EventDetailPage() {
  const { id } = useParams()
  const { user, profile } = useAuthStore()
  const { fetchEventById, publishEvent } = useEvents()
  const { fetchMyRSVP } = useRSVP()
  const { checkInvitation } = useInvitations()

  const [event, setEvent]               = useState(null)
  const [publishing, setPublishing]     = useState(false)
  const [myRSVP, setMyRSVP]             = useState(null)
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState(null)
  const [copied, setCopied]             = useState(false)
  const [guestQR, setGuestQR]           = useState(null)
  const [invited, setInvited]           = useState(null) // null = not checked yet
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [conflictingEvent, setConflictingEvent] = useState(null) // overlapping event if any

  useEffect(() => {
    if (!id) return
    Promise.all([
      fetchEventById(id),
      user ? fetchMyRSVP(id) : Promise.resolve({ data: null, error: null }),
    ]).then(([{ data: ev, error: evErr }, { data: rsvp }]) => {
      if (evErr) { setError(evErr.message); setLoading(false); return }
      setEvent(ev)
      setMyRSVP(rsvp)
      setLoading(false)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id])

  // check invitation for invite-only events once we know the event
  useEffect(() => {
    if (!event || event.event_type !== 'invite_only' || !user) {
      setInvited(null)
      return
    }
    checkInvitation(event.id).then(({ invited: inv }) => setInvited(inv))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, event?.event_type, user?.id])

  // check if the guest already has a confirmed/requested RSVP that overlaps this event
  useEffect(() => {
    if (!event || !user || (profile?.role === 'host' && user?.id === event.host_id)) { setConflictingEvent(null); return }
    // only warn when the guest hasn't already joined this event
    const alreadyIn = myRSVP && ['confirmed', 'checked_in', 'requested', 'waitlisted'].includes(myRSVP.status)
    if (alreadyIn) { setConflictingEvent(null); return }

    supabase
      .from('rsvps')
      .select('id, status, events!inner(id, title, start_time, end_time)')
      .eq('guest_id', user.id)
      .in('status', ['confirmed', 'requested'])
      .neq('event_id', event.id)
      .then(({ data }) => {
        if (!data?.length) { setConflictingEvent(null); return }
        const otherEvents = data.map((r) => r.events)
        const conflict = otherEvents.find((e) =>
          hasScheduleConflict([e], event.start_time, event.end_time),
        )
        setConflictingEvent(conflict ?? null)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, user?.id, myRSVP?.status])

  // generate guest QR whenever myRSVP reaches confirmed status
  useEffect(() => {
    if (myRSVP?.id && (myRSVP.status === 'confirmed' || myRSVP.status === 'checked_in')) {
      generateGuestQR(myRSVP.id).then(setGuestQR).catch(() => {})
    } else {
      setGuestQR(null)
    }
  }, [myRSVP?.id, myRSVP?.status])

  async function handlePublish() {
    setPublishing(true)
    const { error: pubErr } = await publishEvent(event.id)
    setPublishing(false)
    if (!pubErr) setEvent((prev) => ({ ...prev, status: 'published' }))
  }

  function handleRSVPChange(updatedRSVP) {
    setMyRSVP(updatedRSVP ?? null)
  }

  async function handleShare() {
    await navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <p className="text-5xl" aria-hidden="true">😕</p>
        <p className="text-lg font-semibold text-gray-800">Event not found</p>
        <p className="text-sm text-gray-400">{error ?? 'This event may have been removed.'}</p>
      </div>
    )
  }

  const confirmedCount = event.rsvps?.[0]?.count ?? 0
  const isHost         = profile?.role === 'host' && user?.id === event.host_id
  const isInviteOnly   = event.event_type === 'invite_only'
  const isPastEvent    = new Date(event.end_time) < new Date()

  // whether the logged-in guest may see the RSVP form
  const canRSVP =
    !isHost &&
    user &&
    (!isInviteOnly || invited === true)

  return (
    <div className="max-w-3xl mx-auto space-y-8">

      {/* Cover image */}
      {event.cover_image_url ? (
        <img
          src={event.cover_image_url}
          alt={`Cover for ${event.title}`}
          className="w-full h-56 sm:h-72 object-cover rounded-2xl shadow-sm"
        />
      ) : (
        <div className="w-full h-40 sm:h-56 rounded-2xl bg-indigo-50 flex items-center justify-center text-6xl" aria-hidden="true">
          📅
        </div>
      )}

      {/* Header */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-3xl font-extrabold text-gray-900">{event.title}</h1>
            {isInviteOnly && (
              <span className="inline-block rounded-full bg-purple-100 text-purple-700 text-xs font-medium px-2.5 py-0.5">
                Invite only
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Copy event link to clipboard"
            className="self-start shrink-0 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {copied ? '✅ Copied!' : '🔗 Share'}
          </button>
        </div>

        <div className="flex flex-wrap gap-3 text-sm text-gray-600">
          <span>📅 {format(new Date(event.start_time), 'dd MMM yyyy, HH:mm')} → {format(new Date(event.end_time), 'HH:mm')}</span>
          {event.location && <span>📍 {event.location}</span>}
        </div>

        <EventCapacityBadge confirmed={confirmedCount} capacity={event.capacity} />
      </div>

      {/* Draft warning for host */}
      {isHost && event.status === 'draft' && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-amber-800">This event is a draft</p>
            <p className="text-xs text-amber-600 mt-0.5">Guests cannot see it yet. Publish it to make it visible.</p>
          </div>
          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing}
            className="shrink-0 rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            {publishing ? 'Publishing…' : 'Publish now'}
          </button>
        </div>
      )}

      {/* Description */}
      {event.description && (
        <section aria-label="Event description">
          <h2 className="text-lg font-semibold text-gray-800 mb-2">About this event</h2>
          <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{event.description}</p>
        </section>
      )}

      <hr className="border-gray-100" />

      {/* Host view: guest list + QR + invite guests button */}
      {isHost ? (
        <div className="space-y-10">
          <section aria-label="Guest list">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800">Guest List</h2>
              {!isPastEvent && (
                <button
                  type="button"
                  onClick={() => setShowInviteModal(true)}
                  className="rounded-md border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  + Invite Guest
                </button>
              )}
            </div>
            <GuestList eventId={event.id} />
          </section>

          <section aria-label="QR check-in code">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Check-in QR Code</h2>
            <QRCodeDisplay token={event.qr_token} eventTitle={event.title} />
          </section>

          {!isPastEvent && (
            <InviteGuestsModal
              eventId={event.id}
              isOpen={showInviteModal}
              onClose={() => setShowInviteModal(false)}
            />
          )}
        </div>
      ) : (
        /* Guest / public view */
        <section aria-label="RSVP">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">RSVP to this event</h2>

          {!user ? (
            <p className="text-sm text-gray-500">
              <a href="/login" className="text-indigo-600 font-medium hover:underline">Sign in</a>{' '}
              to RSVP for this event.
            </p>
          ) : isInviteOnly && invited === false ? (
            <div className="rounded-lg bg-purple-50 border border-purple-200 px-4 py-3 text-sm text-purple-800">
              <p className="font-medium">This is an invite-only event.</p>
              <p className="text-xs mt-1 text-purple-600">
                You can only join if the host sends you an invitation.
              </p>
            </div>
          ) : isInviteOnly && invited === null ? (
            // still checking invitation status
            <Spinner size="sm" />
          ) : (
            <>
              {conflictingEvent && (
                <div
                  role="alert"
                  className="mb-4 flex gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                >
                  <span aria-hidden="true" className="shrink-0">⚠️</span>
                  <span>
                    You already have <strong>{conflictingEvent.title}</strong> at the same time.
                    You can still request to join, but you may have a scheduling conflict.
                  </span>
                </div>
              )}
              <RSVPForm
                eventId={event.id}
                currentRSVP={myRSVP}
                capacity={event.capacity}
                confirmedCount={confirmedCount}
                onRSVPChange={handleRSVPChange}
              />

              {guestQR && (
                <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-5">
                  <p className="text-sm font-semibold text-indigo-800">Your Entry QR Ticket</p>
                  <img
                    src={guestQR}
                    alt="Your QR ticket for this event"
                    className="rounded-lg border border-indigo-200 shadow-sm"
                    width={200}
                    height={200}
                  />
                  <p className="text-xs text-indigo-600 text-center max-w-xs">
                    Show this at the venue. The host will scan it to check you in.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const a = document.createElement('a')
                      a.href = guestQR
                      a.download = `ticket-${event.title.replace(/\s+/g, '-')}.png`
                      a.click()
                    }}
                    className="rounded-md border border-indigo-300 bg-white px-4 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    Download QR
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
