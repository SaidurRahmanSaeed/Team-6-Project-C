// TEST CASE TABLE
// ID      | Description                                                      | Input                                           | Expected Result                                  | Type
// IT-015  | Guest submits join request on open event                         | no existing RSVP, event not full                | data.status === 'requested', no error            | Integration
// IT-016  | Host approves guest request — email fires                        | approveRSVP(RSVP_ID)                            | data.status === 'confirmed', EmailJS hit         | Integration
// IT-017  | Host rejects guest request — email fires                         | rejectRSVP(RSVP_ID)                             | data.status === 'declined', EmailJS hit          | Integration
// IT-018  | Event at capacity sends guest to waitlist                        | HEAD returns full count, submitRSVP('join')     | data.status === 'waitlisted', no error           | Integration
// IT-019  | Confirmed guest cancels — host receives cancellation email       | cancelMyRSVP(RSVP_ID, EVENT_1_ID, true)         | data.status === 'declined', EmailJS hit          | Integration
// IT-020  | Confirmed guest cancels — next waitlisted guest is auto-promoted | promoteFromWaitlist(EVENT_1_ID)                  | PATCH called, promotion email fires              | Integration
// IT-021  | Host cancels event — confirmed guests are emailed                | cancelEvent(EVENT_1_ID)                          | event.status === 'cancelled', EmailJS hit        | Integration
// IT-022  | Host scans guest QR — checkInGuest sets checked_in with timestamp | checkInGuest(RSVP_ID)                           | data.status === 'checked_in', timestamp set      | Integration

import { renderHook, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import { useRSVP } from '@/hooks/useRSVP'
import { useGuests } from '@/hooks/useGuests'
import { useEvents } from '@/hooks/useEvents'
import useAuthStore from '@/store/authStore'
import {
  server,
  HOST_ID,
  GUEST_ID,
  EVENT_1_ID,
  RSVP_ID,
  SEED_RSVP,
} from '../helpers/mswServer.js'

const MOCK_HOST_USER    = { id: HOST_ID, email: 'host@eventflow.test' }
const MOCK_HOST_PROFILE = { id: HOST_ID, full_name: 'Alice Host', role: 'host' }
const MOCK_GUEST_USER    = { id: GUEST_ID, email: 'guest@eventflow.test' }
const MOCK_GUEST_PROFILE = { id: GUEST_ID, full_name: 'Carol Guest', role: 'guest' }

const SUPABASE_URL = 'https://placeholder.supabase.co'

// helper to set auth store state
function setAuth(user, profile) {
  useAuthStore.setState({ user, profile, loading: false, error: null })
}

beforeEach(() => {
  setAuth(MOCK_GUEST_USER, MOCK_GUEST_PROFILE)
})

describe('RSVP integration', () => {
  it('IT-015: guest submits a join request on an open event — resolves to requested', async () => {
    // Default MSW: GET /rsvps returns [] (no existing), HEAD returns 0 confirmed
    const { result } = renderHook(() => useRSVP())
    const { data, error } = await result.current.submitRSVP(EVENT_1_ID, 'join')

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('requested')
    expect(data.event_id).toBe(EVENT_1_ID)
  })

  it('IT-016: host approves a guest request — status becomes confirmed and email fires', async () => {
    setAuth(MOCK_HOST_USER, MOCK_HOST_PROFILE)

    let emailjsHit = false
    server.use(
      http.post('https://api.emailjs.com/api/v1.0/email/send', () => {
        emailjsHit = true
        return HttpResponse.json({ status: 200 })
      }),
      http.patch(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
        const body = await request.json()
        return HttpResponse.json({ ...SEED_RSVP, ...body })
      }),
    )

    const { result } = renderHook(() => useGuests())
    const { data, error } = await result.current.approveRSVP(RSVP_ID)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('confirmed')

    // approval email is fire-and-forget — give it a moment
    await waitFor(() => expect(emailjsHit).toBe(true), { timeout: 3000 })
  })

  it('IT-017: host rejects a guest request — status becomes declined and email fires', async () => {
    setAuth(MOCK_HOST_USER, MOCK_HOST_PROFILE)

    let emailjsHit = false
    server.use(
      http.post('https://api.emailjs.com/api/v1.0/email/send', () => {
        emailjsHit = true
        return HttpResponse.json({ status: 200 })
      }),
      http.patch(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
        const body = await request.json()
        return HttpResponse.json({ ...SEED_RSVP, ...body })
      }),
    )

    const { result } = renderHook(() => useGuests())
    const { data, error } = await result.current.rejectRSVP(RSVP_ID)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('declined')

    await waitFor(() => expect(emailjsHit).toBe(true), { timeout: 3000 })
  })

  it('IT-018: event at capacity sends the guest to the waitlist', async () => {
    // override HEAD to report full capacity (count equals capacity of 50)
    server.use(
      http.head(`${SUPABASE_URL}/rest/v1/rsvps`, () =>
        new HttpResponse(null, {
          status: 200,
          headers: { 'content-range': '*/50' },
        }),
      ),
      http.post(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
        const body = await request.json()
        return HttpResponse.json({
          id: RSVP_ID,
          event_id: EVENT_1_ID,
          guest_id: GUEST_ID,
          status: 'waitlisted',
          responded_at: new Date().toISOString(),
          checked_in_at: null,
          created_at: new Date().toISOString(),
          ...body,
        })
      }),
    )

    const { result } = renderHook(() => useRSVP())
    const { data, error } = await result.current.submitRSVP(EVENT_1_ID, 'join')

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('waitlisted')
  })

  it('IT-019: confirmed guest cancels — host receives cancellation notification email', async () => {
    let emailjsHit = false
    server.use(
      http.post('https://api.emailjs.com/api/v1.0/email/send', () => {
        emailjsHit = true
        return HttpResponse.json({ status: 200 })
      }),
      http.patch(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
        const body = await request.json()
        return HttpResponse.json({ ...SEED_RSVP, ...body })
      }),
    )

    const { result } = renderHook(() => useRSVP())
    // wasConfirmed=true triggers the host notification
    const { data, error } = await result.current.cancelMyRSVP(RSVP_ID, EVENT_1_ID, true)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('declined')

    await waitFor(() => expect(emailjsHit).toBe(true), { timeout: 3000 })
  })

  it('IT-020: cancellation of confirmed spot triggers waitlist promotion with email', async () => {
    const WAITLIST_RSVP_ID = 'w0000000-0000-0000-0000-000000000001'
    const WAITLIST_GUEST_ID = 'w0000000-0000-0000-0000-000000000002'

    let patchCount = 0
    let emailjsHit = false

    server.use(
      http.post('https://api.emailjs.com/api/v1.0/email/send', () => {
        emailjsHit = true
        return HttpResponse.json({ status: 200 })
      }),
      // maybeSingle() for the oldest waitlisted RSVP
      http.get(`${SUPABASE_URL}/rest/v1/rsvps`, ({ request }) => {
        const url = new URL(request.url)
        const status = url.searchParams.get('status')
        if (status === 'eq.waitlisted') {
          return HttpResponse.json({
            id: WAITLIST_RSVP_ID,
            event_id: EVENT_1_ID,
            guest_id: WAITLIST_GUEST_ID,
            status: 'waitlisted',
            created_at: '2026-01-11T00:00:00.000Z',
          })
        }
        return HttpResponse.json([])
      }),
      http.patch(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
        patchCount++
        const body = await request.json()
        return HttpResponse.json({
          id: WAITLIST_RSVP_ID,
          event_id: EVENT_1_ID,
          guest_id: WAITLIST_GUEST_ID,
          status: 'confirmed',
          ...body,
        })
      }),
      // guest profile for the email helper
      http.get(`${SUPABASE_URL}/rest/v1/profiles`, ({ request }) => {
        const url = new URL(request.url)
        const idParam = url.searchParams.get('id')
        const id = idParam?.replace('eq.', '')
        if (id === WAITLIST_GUEST_ID) {
          return HttpResponse.json({ id, full_name: 'Waitlisted Guest', email: 'waitlisted@test.com' })
        }
        return HttpResponse.json([])
      }),
    )

    const { result } = renderHook(() => useGuests())
    await result.current.promoteFromWaitlist(EVENT_1_ID)

    expect(patchCount).toBeGreaterThan(0)
    await waitFor(() => expect(emailjsHit).toBe(true), { timeout: 3000 })
  })

  it('IT-021: host cancels event — confirmed guests receive cancellation emails', async () => {
    setAuth(MOCK_HOST_USER, MOCK_HOST_PROFILE)

    const emailjsEmails = []
    server.use(
      http.post('https://api.emailjs.com/api/v1.0/email/send', async ({ request }) => {
        const body = await request.json()
        emailjsEmails.push(body)
        return HttpResponse.json({ status: 200 })
      }),
      http.patch(`${SUPABASE_URL}/rest/v1/events`, async ({ request }) => {
        const body = await request.json()
        return HttpResponse.json({ id: EVENT_1_ID, status: 'cancelled', ...body })
      }),
      // confirmed RSVPs for this event
      http.get(`${SUPABASE_URL}/rest/v1/rsvps`, ({ request }) => {
        const url = new URL(request.url)
        const statusParam = url.searchParams.get('status')
        if (statusParam?.includes('confirmed')) {
          return HttpResponse.json([
            { id: RSVP_ID, guest_id: GUEST_ID, event_id: EVENT_1_ID, status: 'confirmed' },
          ])
        }
        return HttpResponse.json([])
      }),
      http.get(`${SUPABASE_URL}/rest/v1/profiles`, ({ request }) => {
        const url = new URL(request.url)
        const idParam = url.searchParams.get('id')
        const ids = idParam?.replace('in.(', '').replace(')', '').split(',') ?? []
        if (ids.includes(GUEST_ID)) {
          return HttpResponse.json([{ id: GUEST_ID, full_name: 'Carol Guest', email: 'guest@eventflow.test' }])
        }
        return HttpResponse.json([])
      }),
    )

    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.cancelEvent(EVENT_1_ID)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('cancelled')

    // cancellation email is fire-and-forget
    await waitFor(() => expect(emailjsEmails.length).toBeGreaterThan(0), { timeout: 3000 })
  })

  it('IT-022: host scans guest QR — checkInGuest sets status to checked_in with a timestamp', async () => {
    server.use(
      http.patch(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
        const body = await request.json()
        return HttpResponse.json({
          ...SEED_RSVP,
          ...body,
          checked_in_at: body.checked_in_at ?? new Date().toISOString(),
        })
      }),
    )

    const { result } = renderHook(() => useGuests())
    const { data, error } = await result.current.checkInGuest(RSVP_ID)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('checked_in')
    expect(data.checked_in_at).not.toBeNull()
  })
})

describe('RSVP duplicate check-in', () => {
  it('IT-022b: checking in an already-checked-in guest returns checked_in without error', async () => {
    const alreadyCheckedIn = { ...SEED_RSVP, status: 'checked_in', checked_in_at: '2026-06-15T19:00:00.000Z' }

    server.use(
      http.patch(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
        const body = await request.json()
        return HttpResponse.json({ ...alreadyCheckedIn, ...body })
      }),
    )

    const { result } = renderHook(() => useGuests())
    const { data, error } = await result.current.checkInGuest(RSVP_ID)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('checked_in')
  })
})
