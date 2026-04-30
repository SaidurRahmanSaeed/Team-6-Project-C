import { format } from 'date-fns'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'
import {
  sendHostRequestNotification,
  sendWaitlistConfirmationEmail,
  sendHostCancellationNotification,
} from '@/lib/emailjs'

export function useRSVP() {
  const { user, profile } = useAuthStore()

  // fire-and-forget — notifies the host that a new join request arrived
  async function triggerHostRequestNotification(eventId) {
    try {
      const { data: event } = await supabase
        .from('events')
        .select('title, start_time, location, host_id')
        .eq('id', eventId)
        .single()

      if (!event) return

      const { data: hostProfile } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('id', event.host_id)
        .single()

      const startDate = new Date(event.start_time)

      await sendHostRequestNotification({
        hostName:   hostProfile?.full_name ?? 'Host',
        hostEmail:  hostProfile?.email ?? '',
        guestName:  profile?.full_name ?? user?.email ?? '',
        guestEmail: profile?.email ?? user?.email ?? '',
        eventName:  event.title,
        eventDate:  format(startDate, 'dd MMMM yyyy'),
        eventVenue: event.location ?? 'TBC',
      })
    } catch (err) {
      console.error('[emailjs] host request notification failed:', err)
    }
  }

  // fire-and-forget — confirms to the guest that they are on the waitlist
  async function triggerWaitlistConfirmationEmail(eventId) {
    try {
      const { data: event } = await supabase
        .from('events')
        .select('title, start_time, location')
        .eq('id', eventId)
        .single()

      if (!event) return

      const startDate = new Date(event.start_time)

      await sendWaitlistConfirmationEmail({
        guestName:  profile?.full_name ?? user?.email ?? '',
        guestEmail: profile?.email ?? user?.email ?? '',
        eventName:  event.title,
        eventDate:  format(startDate, 'dd MMMM yyyy'),
        eventVenue: event.location ?? 'TBC',
      })
    } catch (err) {
      console.error('[emailjs] waitlist confirmation email failed:', err)
    }
  }

  // fire-and-forget — notifies the host when a confirmed guest cancels their spot
  async function triggerHostCancellationNotification(eventId) {
    try {
      const { data: event } = await supabase
        .from('events')
        .select('title, start_time, location, host_id')
        .eq('id', eventId)
        .single()

      if (!event) return

      const { data: hostProfile } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('id', event.host_id)
        .single()

      const startDate = new Date(event.start_time)

      await sendHostCancellationNotification({
        hostName:   hostProfile?.full_name ?? 'Host',
        hostEmail:  hostProfile?.email ?? '',
        guestName:  profile?.full_name ?? user?.email ?? '',
        guestEmail: profile?.email ?? user?.email ?? '',
        eventName:  event.title,
        eventDate:  format(startDate, 'dd MMMM yyyy'),
        eventVenue: event.location ?? 'TBC',
      })
    } catch (err) {
      console.error('[emailjs] host cancellation notification failed:', err)
    }
  }

  // guests never self-confirm — status resolves to 'requested' or 'waitlisted'
  // declining is always direct as 'declined'
  async function submitRSVP(eventId, intentStatus) {
    if (!user) return { data: null, error: new Error('Not authenticated') }

    const status = intentStatus === 'declined' ? 'declined' : await resolveRequestStatus(eventId)

    const { data: existing, error: checkError } = await supabase
      .from('rsvps')
      .select('id, status')
      .eq('event_id', eventId)
      .eq('guest_id', user.id)
      .maybeSingle()

    if (checkError) return { data: null, error: checkError }

    let result
    if (existing) {
      result = await supabase
        .from('rsvps')
        .update({ status, responded_at: new Date().toISOString() })
        .eq('id', existing.id)
        .select()
        .single()
    } else {
      result = await supabase
        .from('rsvps')
        .insert({
          event_id:     eventId,
          guest_id:     user.id,
          status,
          responded_at: new Date().toISOString(),
        })
        .select()
        .single()
    }

    const { data, error } = result

    if (!error) {
      if (status === 'requested') {
        triggerHostRequestNotification(eventId)
      } else if (status === 'waitlisted') {
        triggerWaitlistConfirmationEmail(eventId)
      }
    }

    return { data, error }
  }

  // check current confirmed count vs capacity to decide the right status
  async function resolveRequestStatus(eventId) {
    const [{ count }, { data: event }] = await Promise.all([
      supabase
        .from('rsvps')
        .select('*', { count: 'exact', head: true })
        .eq('event_id', eventId)
        .in('status', ['confirmed', 'checked_in']),
      supabase
        .from('events')
        .select('capacity')
        .eq('id', eventId)
        .single(),
    ])

    const isFull = (count ?? 0) >= (event?.capacity ?? 0)
    return isFull ? 'waitlisted' : 'requested'
  }

  async function fetchMyRSVP(eventId) {
    if (!user) return { data: null, error: null }

    const { data, error } = await supabase
      .from('rsvps')
      .select('*')
      .eq('event_id', eventId)
      .eq('guest_id', user.id)
      .maybeSingle()

    return { data, error }
  }

  async function fetchMyRSVPs() {
    if (!user) return { data: [], error: null }

    const { data, error } = await supabase
      .from('rsvps')
      .select('event_id, status')
      .eq('guest_id', user.id)

    return { data: data ?? [], error }
  }

  // guest cancels their own spot — triggers waitlist promotion in caller
  // if the spot was confirmed, the host also gets an email notification
  async function cancelMyRSVP(rsvpId, eventId, wasConfirmed = false) {
    if (!user) return { data: null, error: new Error('Not authenticated') }

    const { data, error } = await supabase
      .from('rsvps')
      .update({ status: 'declined', responded_at: new Date().toISOString() })
      .eq('id', rsvpId)
      .eq('guest_id', user.id)
      .select()
      .single()

    if (!error && wasConfirmed) {
      triggerHostCancellationNotification(eventId)
    }

    return { data, error }
  }

  return { submitRSVP, fetchMyRSVP, fetchMyRSVPs, cancelMyRSVP }
}
