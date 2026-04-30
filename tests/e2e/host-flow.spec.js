// TEST CASE TABLE
// ID      | Description                                                   | Input                               | Expected Result                          | Type
// E2E-008 | Host can create a new event                                   | valid event form                    | redirected to event detail page          | E2E
// E2E-015 | Host sees guest list section on event detail page              | newly created event                 | "Guest List" heading visible            | E2E
// E2E-016 | Host can export guest list as CSV (requires admin key)         | event with RSVP, click Export CSV   | file download begins                     | E2E

import { test, expect } from '@playwright/test'
import {
  loginAsHost,
  createTestEvent,
  createEventViaAdmin,
  createRSVPViaAdmin,
  clearTestData,
} from '../helpers/e2eHelpers.js'

const NEEDS_ADMIN = !process.env.SUPABASE_SERVICE_ROLE_KEY
const SKIP_MSG    = 'Requires SUPABASE_SERVICE_ROLE_KEY in .env.local'

test.describe('Host flow', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsHost(page)
  })

  test.afterEach(async () => {
    await clearTestData()
  })

  // --------------------------------------------------------
  // E2E-008: create event
  // --------------------------------------------------------
  test('E2E-008: host can create a new event and land on its detail page', async ({ page }) => {
    const title = await createTestEvent(page)

    // we're now on /events/:id — verify the title is shown
    await expect(page.getByRole('heading', { name: title })).toBeVisible({ timeout: 8000 })
  })

  // --------------------------------------------------------
  // E2E-015: guest list section visible on event detail
  // --------------------------------------------------------
  test('E2E-015: host sees the guest list section on event detail page', async ({ page }) => {
    await createTestEvent(page, { title: '[E2E-TEST] Guest List Event' })

    // already on /events/:id after createTestEvent — verify guest list section heading
    await page.waitForURL(/\/events\/[^/]+$/)
    await expect(page.getByRole('heading', { name: 'Guest List', exact: true })).toBeVisible({ timeout: 8000 })
  })

  // --------------------------------------------------------
  // E2E-016: CSV export (needs a guest to exist so the table renders)
  // --------------------------------------------------------
  test('E2E-016: host can download the guest list as a CSV file', async ({ page }) => {
    test.skip(NEEDS_ADMIN, SKIP_MSG)
    const event = await createEventViaAdmin({ title: '[E2E-TEST] CSV Export Event' })
    await createRSVPViaAdmin(event.id, process.env.TEST_GUEST_EMAIL, 'confirmed')

    await page.goto(`/events/${event.id}`)
    await expect(page.getByTestId('guest-list-table')).toBeVisible({ timeout: 8000 })

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /export csv/i }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/\.csv$/)
  })
})
