// ACCESSIBILITY TEST TABLE
// ID      | Description                                              | Input                          | Expected Result                         | Type
// AX-001  | Landing page has no axe WCAG AA violations               | GET /                          | 0 violations                            | Accessibility
// AX-002  | Login page has no axe WCAG AA violations                 | GET /login                     | 0 violations                            | Accessibility
// AX-003  | Register page has no axe WCAG AA violations              | GET /register                  | 0 violations                            | Accessibility
// AX-004  | Dashboard page (host) has no axe WCAG AA violations      | Logged-in host, GET /dashboard | 0 violations                            | Accessibility
// AX-005  | Event detail page has no axe WCAG AA violations          | Published event page           | 0 violations                            | Accessibility
// AX-006  | Check-in error page has no axe WCAG AA violations        | GET /checkin/bad-token         | 0 violations                            | Accessibility
// AX-007  | Login form inputs all have associated labels             | GET /login                     | email + password inputs have labels     | Accessibility
// AX-008  | Register form inputs all have associated labels          | GET /register                  | all inputs have labels                  | Accessibility
// AX-009  | Navbar has a landmark nav element                        | GET /                          | <nav> landmark present                  | Accessibility
// AX-010  | All buttons on landing page have accessible names        | GET /                          | no unlabelled buttons                   | Accessibility
// AX-011  | Login page has no colour contrast violations             | GET /login                     | 0 color-contrast violations             | Accessibility
// AX-012  | Check-in page heading hierarchy is correct               | GET /checkin/bad-token         | h1 present, no skipped levels           | Accessibility

import { test, expect } from '@playwright/test'
import { injectAxe, getViolations, checkA11y } from 'axe-playwright'

const AXE_TAGS = ['wcag2a', 'wcag2aa']

// log each violation in a consistent format so it's easy to read in CI output
function logViolations(violations) {
  for (const v of violations) {
    const nodeHtml = v.nodes?.[0]?.html ?? '(no node)'
    console.error(`VIOLATION: ${v.id} - ${v.help} - ${nodeHtml}`)
  }
}

test.describe('Accessibility — WCAG 2.1 AA (axe-playwright)', () => {

  // ==============================================================
  // Public pages — no auth needed
  // ==============================================================

  test('AX-001: landing page has no axe WCAG AA violations', async ({ page }) => {
    await page.goto('/')
    await injectAxe(page)
    const violations = await getViolations(page, null, { runOnly: { type: 'tag', values: AXE_TAGS } })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  test('AX-002: login page has no axe WCAG AA violations', async ({ page }) => {
    await page.goto('/login')
    await injectAxe(page)
    const violations = await getViolations(page, null, { runOnly: { type: 'tag', values: AXE_TAGS } })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  test('AX-003: register page has no axe WCAG AA violations', async ({ page }) => {
    await page.goto('/register')
    await injectAxe(page)
    const violations = await getViolations(page, null, { runOnly: { type: 'tag', values: AXE_TAGS } })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  test('AX-006: check-in error page has no axe WCAG AA violations', async ({ page }) => {
    await page.goto('/checkin/axe-test-invalid-token-xyz')
    await expect(page.getByRole('heading', { name: 'Invalid QR Code' })).toBeVisible({ timeout: 10000 })
    await injectAxe(page)
    const violations = await getViolations(page, null, { runOnly: { type: 'tag', values: AXE_TAGS } })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  // ==============================================================
  // Form label checks
  // ==============================================================

  test('AX-007: login form inputs all have associated labels', async ({ page }) => {
    await page.goto('/login')
    // axe label rule covers this — run targeted check on just form inputs
    await injectAxe(page)
    const violations = await getViolations(page, 'form', {
      runOnly: { type: 'rule', values: ['label', 'label-content-name-mismatch'] },
    })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  test('AX-008: register form inputs all have associated labels', async ({ page }) => {
    await page.goto('/register')
    await injectAxe(page)
    const violations = await getViolations(page, 'form', {
      runOnly: { type: 'rule', values: ['label', 'label-content-name-mismatch'] },
    })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  // ==============================================================
  // Landmark and structure checks
  // ==============================================================

  test('AX-009: landing page has a nav landmark', async ({ page }) => {
    await page.goto('/')
    const nav = page.locator('nav')
    await expect(nav).toBeVisible()
  })

  test('AX-010: all buttons on landing page have accessible names', async ({ page }) => {
    await page.goto('/')
    await injectAxe(page)
    const violations = await getViolations(page, null, {
      runOnly: { type: 'rule', values: ['button-name'] },
    })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  test('AX-011: login page has no colour contrast violations', async ({ page }) => {
    await page.goto('/login')
    await injectAxe(page)
    const violations = await getViolations(page, null, {
      runOnly: { type: 'rule', values: ['color-contrast'] },
    })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  test('AX-012: check-in error page heading hierarchy is correct', async ({ page }) => {
    await page.goto('/checkin/axe-test-invalid-token-xyz')
    await expect(page.getByRole('heading', { name: 'Invalid QR Code' })).toBeVisible({ timeout: 10000 })
    // must have at least one h1
    const h1 = page.locator('h1')
    await expect(h1).toBeVisible()
    // axe heading-order rule catches skipped levels
    await injectAxe(page)
    const violations = await getViolations(page, null, {
      runOnly: { type: 'rule', values: ['heading-order'] },
    })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  // ==============================================================
  // Authenticated pages — host login required
  // ==============================================================

  test('AX-004: host dashboard page has no axe WCAG AA violations', async ({ page }) => {
    const email    = process.env.TEST_HOST_EMAIL
    const password = process.env.TEST_HOST_PASSWORD
    if (!email || !password) {
      test.skip(true, 'Requires TEST_HOST_EMAIL + TEST_HOST_PASSWORD in .env.local')
      return
    }

    await page.goto('/login')
    await page.getByLabel(/email/i).fill(email)
    await page.getByLabel(/password/i).fill(password)
    await page.getByTestId('login-submit').click()
    await page.waitForURL(/\/dashboard/, { timeout: 15000 })

    await injectAxe(page)
    const violations = await getViolations(page, null, { runOnly: { type: 'tag', values: AXE_TAGS } })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })

  test('AX-005: published event detail page has no axe WCAG AA violations', async ({ page }) => {
    // event-card testids live on the public landing page, not the dashboard
    await page.goto('/')

    const card = page.getByTestId('event-card').first()
    const cardVisible = await card.isVisible().catch(() => false)
    if (!cardVisible) {
      test.skip(true, 'No published events on landing page to test against')
      return
    }

    await card.click()
    await page.waitForURL(/\/events\//, { timeout: 10000 })

    await injectAxe(page)
    const violations = await getViolations(page, null, { runOnly: { type: 'tag', values: AXE_TAGS } })
    logViolations(violations)
    expect(violations).toHaveLength(0)
  })
})
