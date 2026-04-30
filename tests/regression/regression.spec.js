// TEST CASE TABLE
// ID      | Description                                             | Input                               | Expected Result                         | Type
// E2E-003 | Successful host login redirects to /dashboard           | TEST_HOST_EMAIL + password          | URL matches /dashboard                  | Regression
// E2E-005 | Failed login shows inline error message                 | wrong password                      | login-error element visible             | Regression
// E2E-006 | Logout clears session and redirects to /login           | logged-in host                      | user/profile cleared, URL = /login      | Regression
// E2E-008 | Host can create a new event                             | valid event form fields             | redirected to /events/:id               | Regression
// E2E-010 | Host can publish a draft event from dashboard           | click Publish on draft              | status badge changes to published       | Regression
// E2E-019 | Guest can submit a join request                         | click Request to Join               | "Request sent" toast shown              | Regression
// E2E-021 | Full event shows Join Waitlist button                   | capacity=1 event, slot filled       | rsvp-request says "Join Waitlist"       | Regression
// E2E-026 | Logged-in guest with confirmed RSVP is auto-checked-in | confirmed RSVP + QR token           | "You are checked in!" visible           | Regression
// E2E-028 | Invalid QR token shows error page                      | /checkin/<gibberish>                | "Invalid QR Code" heading visible       | Regression

// Regression suite — re-executes critical paths using the same shared helpers as
// the primary E2E specs. Run in isolation with: npx playwright test --grep REGRESSION

import { test, expect } from '@playwright/test'
import {
  loginAsHost,
  loginAsGuest,
  createTestEvent,
  createEventViaAdmin,
  createRSVPViaAdmin,
  clearTestData,
} from '../helpers/e2eHelpers.js'

const NEEDS_ADMIN = !process.env.SUPABASE_SERVICE_ROLE_KEY
const SKIP_MSG    = 'Requires SUPABASE_SERVICE_ROLE_KEY in .env.local'

test.describe('REGRESSION', () => {
  test.afterEach(async () => {
    await clearTestData()
  })

  // ==============================================================
  // Auth regressions
  // ==============================================================

  test('E2E-003: successful host login redirects to /dashboard', async ({ page }) => {
    await loginAsHost(page)
    await expect(page).toHaveURL(/\/dashboard/)
  })

  test('E2E-005: wrong password shows an inline error message', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel(/email/i).fill(process.env.TEST_HOST_EMAIL)
    await page.getByLabel(/password/i).fill('definitelyWrongPassword!')
    await page.getByTestId('login-submit').click()

    await expect(page.getByTestId('login-error')).toBeVisible({ timeout: 8000 })
    expect(page.url()).not.toMatch(/\/dashboard/)
  })

  test('E2E-006: logout clears session and redirects to /', async ({ page }) => {
    await loginAsHost(page)
    await expect(page).toHaveURL(/\/dashboard/)

    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: /sign out/i }).click()

    await page.waitForURL('**/login', { timeout: 8000 })
    await page.goto('/dashboard')
    await page.waitForURL(/\/(login|unauthorized)/, { timeout: 8000 })
  })

  // ==============================================================
  // Event regressions
  // ==============================================================

  test('E2E-008: host can create a new event and land on its detail page', async ({ page }) => {
    await loginAsHost(page)
    const title = await createTestEvent(page, { title: '[E2E-TEST] REG Create Event' })
    await expect(page.getByRole('heading', { name: title })).toBeVisible({ timeout: 8000 })
  })

  // ==============================================================
  // RSVP regressions
  // ==============================================================

  test('E2E-019: guest can submit a join request for an event', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] REG RSVP Event' })

    await loginAsGuest(page)
    await page.goto(`/events/${event.id}`)
    await expect(page.getByTestId('rsvp-request')).toBeVisible({ timeout: 8000 })
    await page.getByTestId('rsvp-request').click()
    await expect(page.getByRole('status')).toContainText(/request sent/i, { timeout: 8000 })
  })

  test('E2E-021: full event shows Join Waitlist button instead of Request to Join', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({
      title: '[E2E-TEST] REG Full Event',
      capacity: 1,
    })
    await createRSVPViaAdmin(event.id, process.env.TEST_HOST_EMAIL, 'confirmed')

    await loginAsGuest(page)
    await page.goto(`/events/${event.id}`)
    await expect(page.getByTestId('rsvp-request')).toHaveText(/join waitlist/i, { timeout: 8000 })
  })

  // ==============================================================
  // Check-in regressions
  // ==============================================================

  test('E2E-026: logged-in guest with confirmed RSVP is auto-checked-in', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] REG Auto Checkin' })
    await createRSVPViaAdmin(event.id, process.env.TEST_GUEST_EMAIL, 'confirmed')

    await loginAsGuest(page)
    await page.goto(`/checkin/${event.qr_token}`)
    await expect(page.getByText('You are checked in!')).toBeVisible({ timeout: 12000 })
  })

  test('E2E-028: invalid QR token shows the Invalid QR Code error page', async ({ page }) => {
    await page.goto('/checkin/regression-invalid-token-xyz')
    await expect(page.getByRole('heading', { name: 'Invalid QR Code' })).toBeVisible({ timeout: 10000 })
  })
})
