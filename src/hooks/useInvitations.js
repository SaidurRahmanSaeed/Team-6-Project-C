import { format } from 'date-fns'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'
import { sendInvitationEmail } from '@/lib/emailjs'

export function useInvitations() {
  const { user } = useAuthStore()

  // fetch all invitations for an event (host use)
  async function fetchInvitations(eventId) {
    const { data, error } = await supabase
      .from('invitations')
      .select('id, email, sent_at, token')
      .eq('event_id', eventId)
      .order('sent_at', { ascending: false })
    return { data: data ?? [], error }
  }

  // send invitation — inserts the row then fires the email
  async function sendInvitation(eventId, email) {
    if (!user) return { data: null, error: new Error('Not authenticated') }

    // upsert so re-inviting the same email just refreshes the row
    const { data, error } = await supabase
      .from('invitations')
      .upsert(
        { event_id: eventId, email: email.toLowerCase().trim(), sent_at: new Date().toISOString() },
        { onConflict: 'event_id,email' },
      )
      .select('id, email, token, sent_at')
      .single()

    if (error) return { data: null, error }

    // fire-and-forget email — never block the host UI on delivery
    fireInviteEmail(eventId, email).catch(() => {})

    return { data, error: null }
  }

  // check if the current user's email has an invitation for this event
  // used by the guest RSVP gate on invite-only events
  async function checkInvitation(eventId) {
    if (!user) return { invited: false }

    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', user.id)
      .single()

    if (!profile?.email) return { invited: false }

    const { data } = await supabase
      .from('invitations')
      .select('id')
      .eq('event_id', eventId)
      .eq('email', profile.email.toLowerCase())
      .maybeSingle()

    return { invited: !!data }
  }

  // ===== private =====

  async function fireInviteEmail(eventId, email) {
    const { data: event } = await supabase
      .from('events')
      .select('title, start_time')
      .eq('id', eventId)
      .single()

    if (!event) return

    const startDate = new Date(event.start_time)
    await sendInvitationEmail({
      guestEmail: email,
      eventName:  event.title,
      eventDate:  format(startDate, 'dd MMMM yyyy'),
      rsvpLink:   `${import.meta.env.VITE_APP_URL}/events/${eventId}`,
    })
  }

  return { fetchInvitations, sendInvitation, checkInvitation }
}
