import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

const SUPABASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
  process.env.VITE_SUPABASE_URL ||
  'https://placeholder.supabase.co'

// ============================================================
// Seed IDs — exported so integration tests can reference them
// ============================================================
export const HOST_ID    = 'a0000000-0000-0000-0000-000000000001'
export const HOST_2_ID  = 'a0000000-0000-0000-0000-000000000002'
export const GUEST_ID   = 'b0000000-0000-0000-0000-000000000001'
export const EVENT_1_ID = 'c0000000-0000-0000-0000-000000000001'
export const EVENT_2_ID = 'c0000000-0000-0000-0000-000000000002'
export const RSVP_ID    = 'd0000000-0000-0000-0000-000000000099'

// ============================================================
// Seed data
// ============================================================
const SEED_PROFILES = [
  {
    id: HOST_ID,
    email: 'host@eventflow.test',
    full_name: 'Alice Host',
    role: 'host',
    avatar_url: null,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: GUEST_ID,
    email: 'guest@eventflow.test',
    full_name: 'Carol Guest',
    role: 'guest',
    avatar_url: null,
    created_at: '2026-01-01T00:00:00.000Z',
  },
]

const SEED_EVENTS = [
  {
    id: EVENT_1_ID,
    host_id: HOST_ID,
    title: 'Tech Mixer 2026',
    description: 'A casual evening for software engineers.',
    location: 'London Bridge Event Space',
    start_time: '2026-06-15T18:00:00+01:00',
    end_time: '2026-06-15T21:00:00+01:00',
    capacity: 50,
    status: 'published',
    cover_image_url: null,
    qr_token: 'seed-qr-token-event-001',
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: EVENT_2_ID,
    host_id: HOST_2_ID,
    title: 'Design Sprint Workshop',
    description: 'Full-day hands-on workshop.',
    location: 'Southbank Studio, Room 3',
    start_time: '2026-07-20T09:00:00+01:00',
    end_time: '2026-07-20T17:00:00+01:00',
    capacity: 20,
    status: 'published',
    cover_image_url: null,
    qr_token: 'seed-qr-token-event-002',
    created_at: '2026-01-01T00:00:00.000Z',
  },
]

export const SEED_RSVP = {
  id: RSVP_ID,
  event_id: EVENT_1_ID,
  guest_id: GUEST_ID,
  status: 'confirmed',
  responded_at: '2026-01-10T12:00:00.000Z',
  checked_in_at: null,
  created_at: '2026-01-10T12:00:00.000Z',
}

// Mock auth session returned for successful logins
export const MOCK_AUTH_RESPONSE = {
  access_token: 'mock-access-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'mock-refresh-token',
  user: {
    id: HOST_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'host@eventflow.test',
    email_confirmed_at: '2026-01-01T00:00:00.000Z',
    confirmed_at: '2026-01-01T00:00:00.000Z',
    last_sign_in_at: new Date().toISOString(),
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { full_name: 'Alice Host', role: 'host' },
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: new Date().toISOString(),
  },
}

// PostgREST sets Accept: application/vnd.pgrst.object+json for .single()/.maybeSingle()
function wantsSingle(request) {
  return (request.headers.get('Accept') || '').includes('pgrst.object')
}

// Return either a JSON object or array based on the Accept header
function respond(request, rowOrNull) {
  if (wantsSingle(request)) {
    if (rowOrNull == null) {
      // 406 when no row found for single, 204 for maybeSingle — supabase-js handles both
      return new HttpResponse(null, { status: 406 })
    }
    return HttpResponse.json(rowOrNull)
  }
  return HttpResponse.json(rowOrNull == null ? [] : [rowOrNull])
}

// ============================================================
// Handlers
// ============================================================
export const handlers = [
  // ----------------------------------------------------------
  // EmailJS
  // ----------------------------------------------------------
  http.post('https://api.emailjs.com/api/v1.0/email/send', () =>
    HttpResponse.json({ status: 200 }),
  ),

  // ----------------------------------------------------------
  // Supabase Auth — token (login + refresh)
  // ----------------------------------------------------------
  http.post(`${SUPABASE_URL}/auth/v1/token`, async ({ request }) => {
    const contentType = request.headers.get('Content-Type') || ''
    let email = ''
    if (contentType.includes('json')) {
      const body = await request.json()
      email = body.email || ''
    } else {
      const text = await request.text()
      const params = new URLSearchParams(text)
      email = params.get('email') || ''
    }

    // Treat a specific email as invalid to simulate IT-003
    if (email === 'wrong@example.com') {
      return HttpResponse.json(
        { error: 'invalid_grant', error_description: 'Invalid login credentials' },
        { status: 400 },
      )
    }

    return HttpResponse.json({
      ...MOCK_AUTH_RESPONSE,
      user: { ...MOCK_AUTH_RESPONSE.user, email: email || MOCK_AUTH_RESPONSE.user.email },
    })
  }),

  // ----------------------------------------------------------
  // Supabase Auth — signup
  // ----------------------------------------------------------
  http.post(`${SUPABASE_URL}/auth/v1/signup`, async ({ request }) => {
    const body = await request.json()
    return HttpResponse.json({
      id: 'new-user-00000000-0000-0000-0000-000000000001',
      aud: 'authenticated',
      role: 'authenticated',
      email: body.email,
      email_confirmed_at: null,
      confirmed_at: null,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: body.data || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
  }),

  // ----------------------------------------------------------
  // Supabase Auth — logout
  // ----------------------------------------------------------
  http.post(`${SUPABASE_URL}/auth/v1/logout`, () =>
    new HttpResponse(null, { status: 204 }),
  ),

  // ----------------------------------------------------------
  // Supabase Auth — get user (called internally after sign-in)
  // ----------------------------------------------------------
  http.get(`${SUPABASE_URL}/auth/v1/user`, () =>
    HttpResponse.json(MOCK_AUTH_RESPONSE.user),
  ),

  // ----------------------------------------------------------
  // Supabase REST — profiles
  // ----------------------------------------------------------
  http.get(`${SUPABASE_URL}/rest/v1/profiles`, ({ request }) => {
    const url = new URL(request.url)
    const idParam    = url.searchParams.get('id')

    let results = [...SEED_PROFILES]
    if (idParam) {
      const id = idParam.replace('eq.', '')
      results = results.filter((p) => p.id === id)
    }

    if (wantsSingle(request)) {
      return respond(request, results[0] ?? null)
    }
    return HttpResponse.json(results)
  }),

  // ----------------------------------------------------------
  // Supabase REST — events GET
  // ----------------------------------------------------------
  http.get(`${SUPABASE_URL}/rest/v1/events`, ({ request }) => {
    const url = new URL(request.url)
    const idParam     = url.searchParams.get('id')
    const statusParam = url.searchParams.get('status')
    const hostIdParam = url.searchParams.get('host_id')
    const selectParam = url.searchParams.get('select') || ''

    let results = [...SEED_EVENTS]
    if (idParam)     results = results.filter((e) => e.id      === idParam.replace('eq.', ''))
    if (statusParam) results = results.filter((e) => e.status  === statusParam.replace('eq.', ''))
    if (hostIdParam) results = results.filter((e) => e.host_id === hostIdParam.replace('eq.', ''))

    // Embed rsvps count when requested (for fetchEventById)
    if (selectParam.includes('rsvps')) {
      results = results.map((e) => ({ ...e, rsvps: [{ count: 3 }] }))
    }

    if (wantsSingle(request)) {
      return respond(request, results[0] ?? null)
    }
    return HttpResponse.json(results)
  }),

  // ----------------------------------------------------------
  // Supabase REST — events POST (insert)
  // ----------------------------------------------------------
  http.post(`${SUPABASE_URL}/rest/v1/events`, async ({ request }) => {
    const body = await request.json()
    const inserted = {
      id: 'new-event-00000000-0000-0000-0000-000000000001',
      title: '',
      description: '',
      location: '',
      start_time: '',
      end_time: '',
      capacity: 1,
      status: 'draft',
      cover_image_url: null,
      qr_token: 'new-qr-token',
      created_at: new Date().toISOString(),
      ...body,
    }
    return respond(request, inserted)
  }),

  // ----------------------------------------------------------
  // Supabase REST — events PATCH (update)
  // ----------------------------------------------------------
  http.patch(`${SUPABASE_URL}/rest/v1/events`, async ({ request }) => {
    const url = new URL(request.url)
    const idParam = url.searchParams.get('id')
    const id = idParam ? idParam.replace('eq.', '') : EVENT_1_ID
    const body = await request.json()
    const base = SEED_EVENTS.find((e) => e.id === id) ?? SEED_EVENTS[0]
    const updated = { ...base, ...body }
    return respond(request, updated)
  }),

  // ----------------------------------------------------------
  // Supabase REST — events DELETE
  // ----------------------------------------------------------
  http.delete(`${SUPABASE_URL}/rest/v1/events`, () =>
    new HttpResponse(null, { status: 204 }),
  ),

  // ----------------------------------------------------------
  // Supabase REST — rsvps GET
  // ----------------------------------------------------------
  http.get(`${SUPABASE_URL}/rest/v1/rsvps`, ({ request }) => {
    const url = new URL(request.url)
    const eventIdParam = url.searchParams.get('event_id')
    const guestIdParam = url.searchParams.get('guest_id')
    const idParam      = url.searchParams.get('id')

    // Default: no existing RSVPs (so insertPath is taken in submitRSVP)
    let results = []

    if (idParam) {
      const id = idParam.replace('eq.', '')
      results = id === RSVP_ID ? [SEED_RSVP] : []
    } else if (eventIdParam || guestIdParam) {
      // Return empty by default — individual tests override this via server.use()
      results = []
    }

    if (wantsSingle(request)) {
      return respond(request, results[0] ?? null)
    }
    return HttpResponse.json(results)
  }),

  // ----------------------------------------------------------
  // Supabase REST — rsvps HEAD (count query for capacity checks)
  // Default returns 0 confirmed RSVPs so event is never full by default.
  // Override per test when you need to simulate a full event.
  // ----------------------------------------------------------
  http.head(`${SUPABASE_URL}/rest/v1/rsvps`, () =>
    new HttpResponse(null, {
      status: 200,
      headers: { 'content-range': '*/0' },
    }),
  ),

  // ----------------------------------------------------------
  // Supabase REST — rsvps POST (insert)
  // ----------------------------------------------------------
  http.post(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
    const body = Array.isArray(await request.clone().json())
      ? (await request.json())[0]
      : await request.json()
    const inserted = {
      id: RSVP_ID,
      event_id: EVENT_1_ID,
      guest_id: GUEST_ID,
      status: 'requested',
      responded_at: new Date().toISOString(),
      checked_in_at: null,
      created_at: new Date().toISOString(),
      ...body,
    }
    return respond(request, inserted)
  }),

  // ----------------------------------------------------------
  // Supabase REST — rsvps PATCH (update / check-in)
  // ----------------------------------------------------------
  http.patch(`${SUPABASE_URL}/rest/v1/rsvps`, async ({ request }) => {
    const body = await request.json()
    const updated = { ...SEED_RSVP, ...body }
    return respond(request, updated)
  }),
]

export const server = setupServer(...handlers)
