import { createClient } from '@supabase/supabase-js'

export const TEST_EVENT_PREFIX = '[E2E-TEST]'

// ============================================================
// Supabase admin client (bypasses RLS via service role key)
// ============================================================

function getAdminClient() {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

// Look up a user ID from the profiles table (has email column)
async function findUserIdByEmail(admin, email) {
  const { data } = await admin.from('profiles').select('id').eq('email', email).single()
  return data?.id ?? null
}

// ============================================================
// Auth helpers
// ============================================================

export async function loginAsHost(page) {
  await page.goto('/login')
  await page.getByLabel(/email/i).fill(process.env.TEST_HOST_EMAIL)
  await page.getByLabel(/password/i).fill(process.env.TEST_HOST_PASSWORD)
  await page.getByTestId('login-submit').click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })
}

export async function loginAsGuest(page) {
  await page.goto('/login')
  await page.getByLabel(/email/i).fill(process.env.TEST_GUEST_EMAIL)
  await page.getByLabel(/password/i).fill(process.env.TEST_GUEST_PASSWORD)
  await page.getByTestId('login-submit').click()
  // LoginForm navigates guests to / (home), not /dashboard
  await page.waitForURL(/\/$/, { timeout: 15000 })
}

// ============================================================
// UI event helpers
// ============================================================

export async function createTestEvent(page, overrides = {}) {
  const title = overrides.title ?? `${TEST_EVENT_PREFIX} Event ${Date.now()}`
  await page.goto('/events/new')

  await page.getByLabel(/title/i).fill(title)
  await page.getByLabel(/start time/i).fill(overrides.start_time ?? '2099-09-01T10:00')
  await page.getByLabel(/end time/i).fill(overrides.end_time ?? '2099-09-01T12:00')
  await page.getByLabel(/capacity/i).fill(String(overrides.capacity ?? 50))

  if (overrides.location) await page.getByLabel(/location/i).fill(overrides.location)
  if (overrides.description) await page.getByLabel(/description/i).fill(overrides.description)

  await page.getByTestId('event-form-submit').click()
  // EventFormPage navigates to /events/:id after successful insert
  await page.waitForURL(/\/events\/[^/]+$/, { timeout: 15000 })

  return title
}

// ============================================================
// Admin event/RSVP helpers (no browser required)
// ============================================================

export async function createEventViaAdmin(overrides = {}) {
  const admin = getAdminClient()
  const hostId = await findUserIdByEmail(admin, process.env.TEST_HOST_EMAIL)
  if (!hostId) throw new Error(`Host user not found: ${process.env.TEST_HOST_EMAIL}`)

  const title = overrides.title ?? `${TEST_EVENT_PREFIX} Admin Event ${Date.now()}`
  const qrToken = overrides.qr_token ?? `e2e-${Math.random().toString(36).slice(2)}-${Date.now()}`

  const { data, error } = await admin.from('events').insert({
    host_id: hostId,
    title,
    description: overrides.description ?? '',
    location: overrides.location ?? 'Test Venue',
    start_time: overrides.start_time ?? '2099-09-01T10:00:00Z',
    end_time: overrides.end_time ?? '2099-09-01T12:00:00Z',
    capacity: overrides.capacity ?? 50,
    status: overrides.status ?? 'published',
    qr_token: qrToken,
  }).select().single()

  if (error) throw new Error(`createEventViaAdmin failed: ${error.message}`)
  return data
}

export async function createRSVPViaAdmin(eventId, guestEmail, status = 'confirmed') {
  const admin = getAdminClient()
  const guestId = await findUserIdByEmail(admin, guestEmail)
  if (!guestId) throw new Error(`Guest user not found: ${guestEmail}`)

  const { data, error } = await admin.from('rsvps').insert({
    event_id: eventId,
    guest_id: guestId,
    status,
    responded_at: new Date().toISOString(),
  }).select().single()

  if (error) throw new Error(`createRSVPViaAdmin failed: ${error.message}`)
  return data
}

// ============================================================
// Cleanup helper — uses service role key to bypass RLS
// ============================================================

export async function clearTestData(prefix = TEST_EVENT_PREFIX) {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    console.warn('clearTestData: missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY — skipping')
    return
  }

  const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })

  const { data: events } = await admin
    .from('events')
    .select('id')
    .like('title', `${prefix}%`)

  if (!events?.length) return

  const ids = events.map((e) => e.id)

  // rsvps and invitations reference events via FK — delete them first
  await admin.from('rsvps').delete().in('event_id', ids)
  await admin.from('invitations').delete().in('event_id', ids)
  await admin.from('events').delete().in('id', ids)
}
