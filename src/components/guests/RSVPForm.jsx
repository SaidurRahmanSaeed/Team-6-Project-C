import { useState } from 'react'
import { useRSVP } from '@/hooks/useRSVP'
import { useGuests } from '@/hooks/useGuests'

// guests never confirm themselves — they request, and hosts approve/reject
// the submitted status will be resolved to 'requested' or 'waitlisted' by the hook
export default function RSVPForm({
  eventId,
  currentRSVP,
  capacity,
  confirmedCount,
  onRSVPChange,
}) {
  const { submitRSVP, cancelMyRSVP } = useRSVP()
  const { promoteFromWaitlist } = useGuests()
  const [submitting, setSubmitting] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [toast, setToast] = useState(null)
  const [activeStatus, setActiveStatus] = useState(currentRSVP?.status ?? null)

  const isFull          = confirmedCount >= capacity
  const isPending       = activeStatus === 'requested'
  const isWaitlisted    = activeStatus === 'waitlisted'
  const isConfirmed     = activeStatus === 'confirmed'
  const isCheckedIn     = activeStatus === 'checked_in'
  const isDeclined      = activeStatus === 'declined'
  const hasActiveStatus = isPending || isWaitlisted || isConfirmed || isCheckedIn

  function showToast(message, type = 'success') {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  async function handleRequest() {
    setSubmitting(true)
    // 'join' is just the intent — the hook resolves it to pending or waitlisted
    const { data, error } = await submitRSVP(eventId, 'join')
    setSubmitting(false)
    if (error) { showToast(error.message, 'error'); return }

    const resolved = data?.status ?? (isFull ? 'waitlisted' : 'requested')
    setActiveStatus(resolved)
    onRSVPChange?.(data)

    if (resolved === 'waitlisted') {
      showToast("You've been added to the waitlist. You'll be notified if a spot opens.")
    } else {
      showToast("Request sent! The host will review it shortly.")
    }
  }

  async function handleDecline() {
    setSubmitting(true)
    const { data, error } = await submitRSVP(eventId, 'declined')
    setSubmitting(false)
    if (error) { showToast(error.message, 'error'); return }
    setActiveStatus('declined')
    onRSVPChange?.(data)
    showToast("You've declined this event.")
  }

  async function handleCancel() {
    if (!currentRSVP?.id) return
    setCancelling(true)
    const { error } = await cancelMyRSVP(currentRSVP.id, eventId, isConfirmed)
    setCancelling(false)
    if (error) { showToast(error.message, 'error'); return }

    // freeing a confirmed spot means a waitlisted guest might get promoted
    promoteFromWaitlist(eventId).catch(() => {})

    setActiveStatus(null)
    onRSVPChange?.(null)
    showToast("Your spot has been cancelled.")
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-gray-700">Your RSVP</p>

      {/* already checked in — nothing to do */}
      {isCheckedIn && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-800 font-medium">
          ✓ You attended this event
        </div>
      )}

      {/* confirmed — show ticket info + cancel option */}
      {isConfirmed && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800 space-y-2">
          <p className="font-medium">✓ You're confirmed for this event</p>
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancel}
            data-testid="rsvp-cancel"
            className="text-xs text-red-600 hover:underline focus:outline-none focus:ring-2 focus:ring-red-400 disabled:opacity-50"
          >
            {cancelling ? 'Cancelling…' : 'Cancel my spot'}
          </button>
        </div>
      )}

      {/* pending — awaiting host review */}
      {isPending && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 space-y-2">
          <p className="font-medium">⏳ Request sent — awaiting host approval</p>
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancel}
            data-testid="rsvp-cancel"
            className="text-xs text-red-600 hover:underline focus:outline-none focus:ring-2 focus:ring-red-400 disabled:opacity-50"
          >
            {cancelling ? 'Cancelling…' : 'Withdraw request'}
          </button>
        </div>
      )}

      {/* waitlisted */}
      {isWaitlisted && (
        <div className="rounded-lg bg-purple-50 border border-purple-200 px-4 py-3 text-sm text-purple-800 space-y-2">
          <p className="font-medium">📋 You're on the waitlist</p>
          <p className="text-xs text-purple-600">
            You'll be confirmed automatically if a spot opens.
          </p>
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancel}
            data-testid="rsvp-cancel"
            className="text-xs text-red-600 hover:underline focus:outline-none focus:ring-2 focus:ring-red-400 disabled:opacity-50"
          >
            {cancelling ? 'Removing…' : 'Leave waitlist'}
          </button>
        </div>
      )}

      {/* declined — offer to request again */}
      {isDeclined && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 space-y-2">
          <p className="font-medium">You declined this event</p>
          <button
            type="button"
            disabled={submitting}
            onClick={handleRequest}
            data-testid="rsvp-request"
            className="text-xs text-indigo-600 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50"
          >
            {submitting ? 'Sending…' : 'Request to join instead?'}
          </button>
        </div>
      )}

      {/* no RSVP yet — show request + decline buttons */}
      {!hasActiveStatus && !isDeclined && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="rsvp-request"
            disabled={submitting}
            onClick={handleRequest}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            {submitting ? 'Sending…' : isFull ? 'Join Waitlist' : 'Request to Join'}
          </button>
          <button
            type="button"
            data-testid="rsvp-decline"
            disabled={submitting}
            onClick={handleDecline}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Decline
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={[
            'rounded-md px-3 py-2 text-sm',
            toast.type === 'error'
              ? 'bg-red-50 border border-red-300 text-red-700'
              : 'bg-green-50 border border-green-300 text-green-700',
          ].join(' ')}
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}
