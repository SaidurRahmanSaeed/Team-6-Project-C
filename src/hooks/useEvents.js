import { format } from 'date-fns'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'
import { sendEventCancellationEmail } from '@/lib/emailjs'

export function useEvents() {
  const { user } = useAuthStore()

  async function fetchEvents() {
    const { data: events, error } = await supabase
      .from('events')
      .select('*')
      .eq('status', 'published')
      .order('start_time', { ascending: true })

    if (error || !events?.length) return { data: events ?? [], error }

    // fetch confirmed+checked_in counts for all events in one extra query
    const ids = events.map((e) => e.id)
    const { data: rsvpRows } = await supabase
      .from('rsvps')
      .select('event_id')
      .in('event_id', ids)
      .in('status', ['confirmed', 'checked_in'])

    const countMap = {}
    for (const r of rsvpRows ?? []) {
      countMap[r.event_id] = (countMap[r.event_id] ?? 0) + 1
    }

    return {
      data: events.map((e) => ({ ...e, rsvps: [{ count: countMap[e.id] ?? 0 }] })),
      error: null,
    }
  }

  async function fetchHostEvents(hostId) {
    const { data, error } = await supabase
      .from('events')
      .select('*, rsvps(count)')
      .eq('host_id', hostId)
      .order('start_time', { ascending: true })
    return { data, error }
  }

  async function fetchEventById(id) {
    const [{ data, error }, { count }] = await Promise.all([
      supabase.from('events').select('*').eq('id', id).single(),
      // only count confirmed + checked_in so declined/pending don't block capacity
      supabase
        .from('rsvps')
        .select('*', { count: 'exact', head: true })
        .eq('event_id', id)
        .in('status', ['confirmed', 'checked_in']),
    ])
    if (error) return { data, error }
    return { data: { ...data, rsvps: [{ count: count ?? 0 }] }, error: null }
  }

  async function createEvent(payload) {
    if (!user) return { data: null, error: new Error('Not authenticated') }
    if (payload.end_time && payload.start_time && payload.end_time <= payload.start_time) {
      return { data: null, error: new Error('End time must be after start time') }
    }
    // strip relational fields that aren't real columns on events
    const { rsvps: _r, ...cleanPayload } = payload
    const { data, error } = await supabase
      .from('events')
      .insert({ ...cleanPayload, host_id: user.id })
      .select()
      .single()
    return { data, error }
  }

  async function updateEvent(id, payload) {
    if (!user) return { data: null, error: new Error('Not authenticated') }
    // strip relational fields — rsvps comes back from fetchEventById and must not
    // be sent back to Supabase or it throws a schema cache error
    const { rsvps: _r, ...cleanPayload } = payload
    const { data, error } = await supabase
      .from('events')
      .update(cleanPayload)
      .eq('id', id)
      .eq('host_id', user.id)
      .select()
      .single()
    return { data, error }
  }

  async function deleteEvent(id) {
    if (!user) return { data: null, error: new Error('Not authenticated') }
    const { data, error } = await supabase
      .from('events')
      .delete()
      .eq('id', id)
      .eq('host_id', user.id)
    return { data, error }
  }

  async function publishEvent(id) {
    return updateEvent(id, { status: 'published' })
  }

  // sets status to cancelled then fires cancellation emails to all confirmed guests
  async function cancelEvent(id) {
    const { data, error } = await updateEvent(id, { status: 'cancelled' })
    if (error) return { data, error }

    // fire-and-forget — don't block the UI on email delivery
    notifyConfirmedGuestsOfCancellation(id).catch(() => {})

    return { data, error }
  }

  // ===== private =====

  async function notifyConfirmedGuestsOfCancellation(eventId) {
    const { data: event } = await supabase
      .from('events')
      .select('title, start_time, location')
      .eq('id', eventId)
      .single()

    if (!event) return

    const { data: rsvps } = await supabase
      .from('rsvps')
      .select('guest_id')
      .eq('event_id', eventId)
      .in('status', ['confirmed', 'checked_in'])

    if (!rsvps?.length) return

    const guestIds = rsvps.map((r) => r.guest_id)
    const { data: profiles } = await supabase
      .from('profiles')
      .select('full_name, email')
      .in('id', guestIds)

    if (!profiles?.length) return

    const startDate = new Date(event.start_time)
    const eventDate = format(startDate, 'dd MMMM yyyy')
    const eventVenue = event.location ?? 'TBC'

    // send in parallel — allSettled so one failure doesn't stop the rest
    await Promise.allSettled(
      profiles.map((p) =>
        sendEventCancellationEmail({
          guestName:  p.full_name,
          guestEmail: p.email,
          eventName:  event.title,
          eventDate,
          eventVenue,
        }),
      ),
    )
  }

  return {
    fetchEvents,
    fetchHostEvents,
    fetchEventById,
    createEvent,
    updateEvent,
    deleteEvent,
    publishEvent,
    cancelEvent,
  }
}
