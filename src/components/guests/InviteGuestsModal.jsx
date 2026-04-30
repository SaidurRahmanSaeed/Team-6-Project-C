import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import Modal from '@/components/ui/Modal'
import { useInvitations } from '@/hooks/useInvitations'

export default function InviteGuestsModal({ eventId, isOpen, onClose }) {
  const { sendInvitation, fetchInvitations } = useInvitations()
  const [email, setEmail]             = useState('')
  const [sending, setSending]         = useState(false)
  const [error, setError]             = useState(null)
  const [successMsg, setSuccessMsg]   = useState(null)
  const [invitations, setInvitations] = useState([])
  const [loadingList, setLoadingList] = useState(true)

  useEffect(() => {
    if (!isOpen || !eventId) return
    setLoadingList(true)
    fetchInvitations(eventId).then(({ data }) => {
      setInvitations(data)
      setLoadingList(false)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, eventId])

  async function handleSend(e) {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    const trimmed = email.trim().toLowerCase()
    if (!trimmed) { setError('Please enter an email address.'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.')
      return
    }

    setSending(true)
    const { data, error: sendErr } = await sendInvitation(eventId, trimmed)
    setSending(false)

    if (sendErr) {
      setError(sendErr.message)
      return
    }

    setEmail('')
    setSuccessMsg(`Invitation sent to ${trimmed}`)

    // add to the list if it's a new entry; update sent_at if resent
    setInvitations((prev) => {
      const exists = prev.find((inv) => inv.id === data.id)
      if (exists) return prev.map((inv) => (inv.id === data.id ? data : inv))
      return [data, ...prev]
    })
  }

  return (
    <Modal open={isOpen} onClose={onClose} title="Invite Guests">
      <div className="space-y-5">
        <form onSubmit={handleSend} className="flex gap-2">
          <div className="flex-1">
            <label htmlFor="invite-email" className="sr-only">Guest email</label>
            <input
              id="invite-email"
              type="email"
              placeholder="guest@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={sending}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            data-testid="send-invite-btn"
            className="shrink-0 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {sending ? 'Sending…' : 'Send Invite'}
          </button>
        </form>

        {error && (
          <p role="alert" className="text-sm text-red-600">{error}</p>
        )}
        {successMsg && (
          <p role="status" className="text-sm text-green-700">{successMsg}</p>
        )}

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
            Sent Invitations
          </p>
          {loadingList ? (
            <div className="space-y-1 animate-pulse">
              {[1, 2].map((i) => <div key={i} className="h-8 bg-gray-100 rounded" />)}
            </div>
          ) : invitations.length === 0 ? (
            <p className="text-sm text-gray-400">No invitations sent yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 overflow-hidden">
              {invitations.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between px-3 py-2 bg-white text-sm">
                  <span className="text-gray-800">{inv.email}</span>
                  <span className="text-xs text-gray-400">
                    {inv.sent_at ? format(new Date(inv.sent_at), 'dd MMM yyyy') : '—'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}
