// TEST CASE TABLE
// ID      | Description                                                       | Input                               | Expected Result                          | Type
// E2E-025 | Navigating to /checkin/:validToken shows event details             | valid qr_token                      | event title visible on page              | E2E
// E2E-026 | Logged-in guest with confirmed RSVP gets checked in automatically  | guest + confirmed RSVP + valid token| "You are checked in!" visible            | E2E
// E2E-027 | Guest without RSVP sees error message on check-in page            | no RSVP record                      | "No confirmed RSVP found" visible        | E2E
// E2E-028 | Invalid QR token shows "Invalid QR Code" error                    | gibberish token                     | "Invalid QR Code" heading visible        | E2E
// E2E-029 | Unauthenticated user on check-in page sees Login button           | no session + valid token            | "Sign in to check in" link visible       | E2E
// E2E-030 | After check-in, guest list shows updated checked_in status        | guest checks in via QR page         | host sees "checked in" in guest list     | E2E

import { test, expect } from '@playwright/test'
import {
  loginAsHost,
  loginAsGuest,
  createEventViaAdmin,
  createRSVPViaAdmin,
  clearTestData,
} from '../helpers/e2eHelpers.js'

const NEEDS_ADMIN = !process.env.SUPABASE_SERVICE_ROLE_KEY
const SKIP_MSG = 'Requires SUPABASE_SERVICE_ROLE_KEY in .env.local'

test.describe('QR check-in flow', () => {
  test.afterEach(async () => {
    await clearTestData()
  })

  // --------------------------------------------------------
  // E2E-025: Valid token shows event details
  // --------------------------------------------------------
  test('E2E-025: valid QR token displays the event details on the check-in page', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] Checkin Details Event' })

    await page.goto(`/checkin/${event.qr_token}`)

    // GuestCheckInPage renders the event title inside an h1 once the token is valid
    await expect(page.getByRole('heading', { name: '[E2E-TEST] Checkin Details Event' })).toBeVisible({ timeout: 10000 })
  })

  // --------------------------------------------------------
  // E2E-026: Logged-in guest with confirmed RSVP is auto-checked-in
  // --------------------------------------------------------
  test('E2E-026: logged-in guest with confirmed RSVP is checked in automatically', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] Auto Checkin Event' })
    await createRSVPViaAdmin(event.id, process.env.TEST_GUEST_EMAIL, 'confirmed')

    await loginAsGuest(page)
    await page.goto(`/checkin/${event.qr_token}`)

    // GuestCheckInPage auto-triggers checkInGuest and shows success panel
    await expect(page.getByText('You are checked in!')).toBeVisible({ timeout: 12000 })
  })

  // --------------------------------------------------------
  // E2E-027: Guest without RSVP sees "no RSVP" error
  // --------------------------------------------------------
  test('E2E-027: guest without a confirmed RSVP sees the no-RSVP error panel', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] No RSVP Checkin Event' })
    // intentionally do NOT create an RSVP for the guest

    await loginAsGuest(page)
    await page.goto(`/checkin/${event.qr_token}`)

    await expect(page.getByText(/No confirmed RSVP found/i)).toBeVisible({ timeout: 10000 })
  })

  // --------------------------------------------------------
  // E2E-028: Invalid token shows "Invalid QR Code"
  // --------------------------------------------------------
  test('E2E-028: navigating to a gibberish QR token shows the Invalid QR Code error', async ({ page }) => {
    await page.goto('/checkin/definitely-not-a-valid-qr-token-abc123xyz')

    await expect(page.getByRole('heading', { name: 'Invalid QR Code' })).toBeVisible({ timeout: 10000 })
  })

  // --------------------------------------------------------
  // E2E-029: Unauthenticated user sees login link
  // --------------------------------------------------------
  test('E2E-029: unauthenticated user on check-in page sees the Sign in link', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] Auth Required Checkin Event' })

    // navigate without logging in — fresh context has no session
    await page.goto(`/checkin/${event.qr_token}`)

    // GuestCheckInPage renders a "Sign in to check in" link when user is null
    await expect(page.getByRole('link', { name: /sign in to check in/i })).toBeVisible({ timeout: 10000 })
  })

  // --------------------------------------------------------
  // E2E-030: After check-in, guest list shows checked_in status
  // --------------------------------------------------------
  test('E2E-030: host sees checked_in status in guest list after guest self-checks-in', async ({ page, browser }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] Post Checkin Guest List Event' })
    await createRSVPViaAdmin(event.id, process.env.TEST_GUEST_EMAIL, 'confirmed')

    // guest page: login and navigate to check-in URL
    await loginAsGuest(page)
    await page.goto(`/checkin/${event.qr_token}`)
    await expect(page.getByText('You are checked in!')).toBeVisible({ timeout: 12000 })

    // host page: open a second context to view the guest list
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()

    try {
      await loginAsHost(hostPage)
      await hostPage.goto(`/events/${event.id}`)

      await expect(hostPage.getByTestId('guest-list-table')).toBeVisible({ timeout: 10000 })
      // the status badge for the checked_in status (exact match avoids the "Checked In At" column header)
      await expect(hostPage.getByText('Checked In', { exact: true })).toBeVisible({ timeout: 8000 })
    } finally {
      await hostCtx.close()
    }
  })
})
