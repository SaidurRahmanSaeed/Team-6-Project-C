// TEST CASE TABLE
// ID      | Description                                                   | Input                               | Expected Result                          | Type
// E2E-017 | Guest can browse public events on landing page                | navigate to /                       | event cards visible                      | E2E
// E2E-018 | Guest can view event detail page                              | click event card                    | event title visible on detail page       | E2E
// E2E-019 | Guest can submit a join request to an event                   | click Request to Join               | "Request sent" toast shown               | E2E
// E2E-020 | Guest can decline an event                                    | click Decline                       | "declined" toast shown                   | E2E
// E2E-021 | Full event shows Join Waitlist instead of Request to Join     | capacity=1 event already full       | rsvp-request button says "Join Waitlist" | E2E
// E2E-022 | Guest sees their RSVPs on /my-rsvps page                      | guest with existing RSVP            | RSVP entry visible                       | E2E
// E2E-023 | EmailJS notification endpoint called after RSVP               | guest RSVPs + route intercept       | emailjs request intercepted              | E2E
// E2E-024 | Guest can share event URL using share button                  | click Share button                  | button text changes to Copied!           | E2E

import { test, expect } from '@playwright/test'
import {
  loginAsGuest,
  createEventViaAdmin,
  createRSVPViaAdmin,
  clearTestData,
} from '../helpers/e2eHelpers.js'

// convenience — skip tests that rely on admin client when the key is absent
const NEEDS_ADMIN = !process.env.SUPABASE_SERVICE_ROLE_KEY
const SKIP_MSG = 'Requires SUPABASE_SERVICE_ROLE_KEY in .env.local'

test.describe('Guest flow', () => {
  test.afterEach(async () => {
    await clearTestData()
  })

  // --------------------------------------------------------
  // E2E-017: Browse public events on landing page
  // --------------------------------------------------------
  test('E2E-017: guest can browse public events on the landing page without logging in', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    // create a published event so the list is non-empty
    await createEventViaAdmin({ title: '[E2E-TEST] Public Browse Event' })

    await page.goto('/')
    // the event card links should appear
    const cards = page.getByTestId('event-card')
    await expect(cards.first()).toBeVisible({ timeout: 10000 })
  })

  // --------------------------------------------------------
  // E2E-018: View event detail page
  // --------------------------------------------------------
  test('E2E-018: guest can view an event detail page by clicking an event card', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] Detail View Event' })

    await page.goto('/')
    // click the card for our test event
    await page.getByTestId('event-card').filter({ hasText: '[E2E-TEST] Detail View Event' }).click()

    await page.waitForURL(/\/events\/[^/]+$/, { timeout: 10000 })
    await expect(page.getByRole('heading', { name: '[E2E-TEST] Detail View Event' })).toBeVisible({ timeout: 8000 })
  })

  // --------------------------------------------------------
  // E2E-019: submit join request
  // --------------------------------------------------------
  test('E2E-019: guest can submit a join request for an event', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] RSVP Confirmed Event' })

    await loginAsGuest(page)
    await page.goto(`/events/${event.id}`)

    await expect(page.getByTestId('rsvp-request')).toBeVisible({ timeout: 8000 })
    await page.getByTestId('rsvp-request').click()

    // RSVPForm shows a live-region toast
    await expect(page.getByRole('status')).toContainText(/request sent/i, { timeout: 8000 })
  })

  // --------------------------------------------------------
  // E2E-020: Decline an event
  // --------------------------------------------------------
  test('E2E-020: guest can decline an event', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] RSVP Decline Event' })

    await loginAsGuest(page)
    await page.goto(`/events/${event.id}`)

    // decline directly from initial state (both Request and Decline are shown)
    await expect(page.getByTestId('rsvp-decline')).toBeVisible({ timeout: 8000 })
    await page.getByTestId('rsvp-decline').click()
    await expect(page.getByRole('status')).toContainText(/declined/i, { timeout: 8000 })
  })

  // --------------------------------------------------------
  // E2E-021: Full event — button text changes to "Join Waitlist"
  // --------------------------------------------------------
  test('E2E-021: button shows "Join Waitlist" when event is at full capacity', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    // capacity=1, fill the slot with the host user so the guest sees the event as full
    const event = await createEventViaAdmin({
      title: '[E2E-TEST] Full Capacity Event',
      capacity: 1,
    })
    // use the host email to fill the one available slot (host is a real auth.users entry)
    await createRSVPViaAdmin(event.id, process.env.TEST_HOST_EMAIL, 'confirmed')

    await loginAsGuest(page)
    await page.goto(`/events/${event.id}`)

    // when full, the Request to Join button changes text to Join Waitlist (still enabled)
    const requestBtn = page.getByTestId('rsvp-request')
    await expect(requestBtn).toBeVisible({ timeout: 8000 })
    await expect(requestBtn).toHaveText(/join waitlist/i, { timeout: 4000 })
  })

  // --------------------------------------------------------
  // E2E-022: My RSVPs page
  // --------------------------------------------------------
  test('E2E-022: guest sees their RSVPs listed on /my-rsvps', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] My RSVPs Event' })
    await createRSVPViaAdmin(event.id, process.env.TEST_GUEST_EMAIL, 'confirmed')

    await loginAsGuest(page)
    await page.goto('/my-rsvps')

    await expect(page.getByRole('heading', { name: /my rsvps/i })).toBeVisible({ timeout: 8000 })
    // the event title should appear as a link in the RSVP list
    await expect(page.getByRole('link', { name: /\[E2E-TEST\] My RSVPs Event/i })).toBeVisible({ timeout: 8000 })
  })

  // --------------------------------------------------------
  // E2E-023: EmailJS notification intercepted after RSVP
  // --------------------------------------------------------
  test('E2E-023: EmailJS endpoint is called when a guest RSVPs', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] Email Notify Event' })

    let emailjsHit = false
    // intercept outbound EmailJS requests before the app page loads
    await page.route('https://api.emailjs.com/**', (route) => {
      emailjsHit = true
      route.fulfill({ status: 200, body: 'OK', contentType: 'text/plain' })
    })

    await loginAsGuest(page)
    await page.goto(`/events/${event.id}`)

    await expect(page.getByTestId('rsvp-request')).toBeVisible({ timeout: 8000 })
    await page.getByTestId('rsvp-request').click()
    await expect(page.getByRole('status')).toContainText(/request sent/i, { timeout: 8000 })

    // give the fire-and-forget notification a moment to fly
    await page.waitForTimeout(3000)
    expect(emailjsHit).toBe(true)
  })

  // --------------------------------------------------------
  // E2E-024: Share button copies event URL
  // --------------------------------------------------------
  test('E2E-024: share button feedback changes to Copied! after click', async ({ page, context }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    // grant clipboard permission so navigator.clipboard.writeText doesn't throw
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])

    const event = await createEventViaAdmin({ title: '[E2E-TEST] Share Event' })
    await page.goto(`/events/${event.id}`)

    // button has aria-label="Copy event link to clipboard" which overrides its emoji text
    const shareBtn = page.getByRole('button', { name: /copy event link/i })
    await expect(shareBtn).toBeVisible({ timeout: 8000 })
    await shareBtn.click()

    // button text temporarily changes to "✅ Copied!" while aria-label stays the same
    await expect(shareBtn).toContainText(/copied/i, { timeout: 4000 })
  })
})
