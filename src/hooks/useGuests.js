import { format } from 'date-fns'
import { supabase } from '@/lib/supabaseClient'
import {
  sendGuestApprovalEmail,
  sendGuestRejectionEmail,
  sendWaitlistPromotionEmail,
} from '@/lib/emailjs'

export function useGuests() {
  // using separate queries instead of embedded joins to avoid Supabase schema
  // cache issues with FK hints — the join approach silently returns null profiles
  async function fetchGuestsByEvent(eventId) {
    const { data: rsvps, error } = await supabase
      .from('rsvps')
      .select('id, status, responded_at, checked_in_at, created_at, guest_id')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true })

    if (error) return { data: null, error }
    if (!rsvps?.length) return { data: [], error: null }

    const guestIds = [...new Set(rsvps.map((r) => r.guest_id))]
    const { data: profiles, error: profileErr } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', guestIds)

    if (profileErr) return { data: null, error: profileErr }

    const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))
    const data = rsvps.map((r) => ({ ...r, profiles: profileMap[r.guest_id] ?? null }))

    return { data, error: null }
  }

  async function updateRSVPStatus(rsvpId, status) {
    const { data, error } = await supabase
      .from('rsvps')
      .update({ status, responded_at: new Date().toISOString() })
      .eq('id', rsvpId)
      .select()
      .single()

    return { data, error }
  }

  async function checkInGuest(rsvpId) {
    const { data, error } = await supabase
      .from('rsvps')
      .update({ status: 'checked_in', checked_in_at: new Date().toISOString() })
      .eq('id', rsvpId)
      .select()
      .single()

    return { data, error }
  }

  async function fetchRSVPById(rsvpId) {
    const { data: rsvp, error } = await supabase
      .from('rsvps')
      .select('id, status, checked_in_at, responded_at, guest_id, event_id')
      .eq('id', rsvpId)
      .single()

    if (error || !rsvp) return { data: rsvp ?? null, error }

    const [{ data: profile }, { data: event }] = await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, email')
        .eq('id', rsvp.guest_id)
        .maybeSingle(),
      supabase
        .from('events')
        .select('id, title, start_time, end_time, location, host_id')
        .eq('id', rsvp.event_id)
        .maybeSingle(),
    ])

    return {
      data: { ...rsvp, profiles: profile ?? null, events: event ?? null },
      error: null,
    }
  }

  // host approves a pending request — sends guest confirmation email then
  // does NOT trigger waitlist (approving fills a slot, not frees one)
  async function approveRSVP(rsvpId) {
    const { data, error } = await supabase
      .from('rsvps')
      .update({ status: 'confirmed', responded_at: new Date().toISOString() })
      .eq('id', rsvpId)
      .select('id, guest_id, event_id')
      .single()

    if (error || !data) return { data, error }

    // fire-and-forget approval email
    sendApprovalEmailForRSVP(data).catch(() => {})

    return { data, error: null }
  }

  // host rejects a pending request — sends guest rejection email
  // rejecting a pending RSVP doesn't free a confirmed slot so no waitlist promotion
  async function rejectRSVP(rsvpId) {
    const { data, error } = await supabase
      .from('rsvps')
      .update({ status: 'declined', responded_at: new Date().toISOString() })
      .eq('id', rsvpId)
      .select('id, guest_id, event_id')
      .single()

    if (error || !data) return { data, error }

    sendRejectionEmailForRSVP(data).catch(() => {})

    return { data, error: null }
  }

  // called after a confirmed guest cancels — promotes the oldest waitlisted guest
  async function promoteFromWaitlist(eventId) {
    // find the first waitlisted RSVP by created_at
    const { data: waitlisted } = await supabase
      .from('rsvps')
      .select('id, guest_id')
      .eq('event_id', eventId)
      .eq('status', 'waitlisted')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (!waitlisted) return // nobody on the waitlist

    const { data: promoted, error } = await supabase
      .from('rsvps')
      .update({ status: 'confirmed', responded_at: new Date().toISOString() })
      .eq('id', waitlisted.id)
      .select('id, guest_id, event_id')
      .single()

    if (error || !promoted) return

    sendApprovalEmailForRSVP(promoted).catch(() => {})
  }

  // ===== private helpers =====

  async function sendApprovalEmailForRSVP({ guest_id, event_id }) {
    try {
      const [{ data: guestProfile }, { data: event }] = await Promise.all([
        supabase.from('profiles').select('full_name, email').eq('id', guest_id).single(),
        supabase
          .from('events')
          .select('title, start_time, location, host_id')
          .eq('id', event_id)
          .single(),
      ])
      if (!guestProfile || !event) return

      const { data: hostProfile } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('id', event.host_id)
        .single()

      const startDate = new Date(event.start_time)
      await sendGuestApprovalEmail({
        guestName:  guestProfile.full_name,
        guestEmail: guestProfile.email,
        hostName:   hostProfile?.full_name ?? 'Host',
        hostEmail:  hostProfile?.email ?? '',
        eventName:  event.title,
        eventDate:  format(startDate, 'dd MMMM yyyy'),
        eventTime:  format(startDate, 'HH:mm'),
        eventVenue: event.location ?? 'TBC',
        qrCodeUrl:  `${import.meta.env.VITE_APP_URL}/my-rsvps`,
      })
    } catch (err) {
      console.error('[emailjs] approval email failed:', err)
    }
  }

  async function sendRejectionEmailForRSVP({ guest_id, event_id }) {
    try {
      const [{ data: guestProfile }, { data: event }] = await Promise.all([
        supabase.from('profiles').select('full_name, email').eq('id', guest_id).single(),
        supabase
          .from('events')
          .select('title, start_time, location')
          .eq('id', event_id)
          .single(),
      ])
      if (!guestProfile || !event) return

      const startDate = new Date(event.start_time)
      await sendGuestRejectionEmail({
        guestName:  guestProfile.full_name,
        guestEmail: guestProfile.email,
        eventName:  event.title,
        eventDate:  format(startDate, 'dd MMMM yyyy'),
        eventVenue: event.location ?? 'TBC',
      })
    } catch (err) {
      console.error('[emailjs] rejection email failed:', err)
    }
  }

  // exported so useEvents cancelEvent can call it for each confirmed guest
  async function sendWaitlistPromotionEmailForRSVP({ guest_id, event_id }) {
    try {
      const [{ data: guestProfile }, { data: event }] = await Promise.all([
        supabase.from('profiles').select('full_name, email').eq('id', guest_id).single(),
        supabase.from('events').select('title, start_time, location').eq('id', event_id).single(),
      ])
      if (!guestProfile || !event) return

      const startDate = new Date(event.start_time)
      await sendWaitlistPromotionEmail({
        guestName:  guestProfile.full_name,
        guestEmail: guestProfile.email,
        eventName:  event.title,
        eventDate:  format(startDate, 'dd MMMM yyyy'),
        eventTime:  format(startDate, 'HH:mm'),
        eventVenue: event.location ?? 'TBC',
        qrCodeUrl:  `${import.meta.env.VITE_APP_URL}/my-rsvps`,
      })
    } catch (err) {
      console.error('[emailjs] waitlist promotion email failed:', err)
    }
  }

  return {
    fetchGuestsByEvent,
    updateRSVPStatus,
    checkInGuest,
    fetchRSVPById,
    approveRSVP,
    rejectRSVP,
    promoteFromWaitlist,
    sendWaitlistPromotionEmailForRSVP,
  }
}
