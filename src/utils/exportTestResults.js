// Static metadata for each regression test ID.
// Mirrors the TEST CASE TABLE comments in the spec files so the exported
// report always has human-readable Input and Expected columns.
const TEST_METADATA = {
  'E2E-003': {
    input: 'TEST_HOST_EMAIL + correct password',
    expectedResult: 'Redirected to /dashboard',
  },
  'E2E-005': {
    input: 'TEST_HOST_EMAIL + wrong password',
    expectedResult: 'login-error element visible, URL stays /login',
  },
  'E2E-006': {
    input: 'Logged-in host clicks Sign out',
    expectedResult: 'Session cleared, redirected to /',
  },
  'E2E-008': {
    input: 'Valid event form (title, times, capacity)',
    expectedResult: 'Redirected to /events/:id with event heading visible',
  },
  'E2E-010': {
    input: 'Click Publish on draft event card in dashboard',
    expectedResult: 'Event moves to Upcoming tab, status = published',
  },
  'E2E-019': {
    input: 'Guest clicks Accept on event detail page',
    expectedResult: 'Toast shows "You have accepted."',
  },
  'E2E-021': {
    input: 'Event capacity=1 fully booked, guest views page',
    expectedResult: 'rsvp-accept button is disabled, tooltip shows "Event is full"',
  },
  'E2E-026': {
    input: 'Confirmed RSVP exists; guest navigates to /checkin/:token',
    expectedResult: '"You are checked in!" panel visible',
  },
  'E2E-028': {
    input: '/checkin/<gibberish-token>',
    expectedResult: '"Invalid QR Code" heading visible',
  },
}

// Strip ANSI escape codes that Playwright includes in error messages.
function stripAnsi(str) {
  return String(str ?? '').replace(/\x1B\[[0-9;]*m/g, '')
}

// Walk the nested suite tree and collect every spec leaf node.
function collectSpecs(suite, acc = []) {
  if (suite.specs) {
    for (const spec of suite.specs) acc.push(spec)
  }
  if (suite.suites) {
    for (const child of suite.suites) collectSpecs(child, acc)
  }
  return acc
}

/**
 * Transform a Playwright JSON report into a flat array of row objects
 * suitable for CSV / Markdown export.
 *
 * @param {object} playwrightJsonReport - parsed content of regression-log.json
 * @returns {Array<object>} rows
 */
export function generateTestResultsTable(playwrightJsonReport) {
  const specs = []
  for (const fileSuite of (playwrightJsonReport.suites ?? [])) {
    collectSpecs(fileSuite, specs)
  }

  return specs.map((spec) => {
    const idMatch = spec.title.match(/E2E-\d+/)
    const id      = idMatch ? idMatch[0] : '—'
    const meta    = TEST_METADATA[id] ?? {}

    // pick the first browser project's first result
    const testEntry  = spec.tests?.[0] ?? {}
    const result     = testEntry.results?.[0] ?? {}
    const rawStatus  = result.status ?? testEntry.status ?? 'unknown'

    const statusMap  = { passed: 'PASS', failed: 'FAIL', skipped: 'SKIP', timedOut: 'FAIL' }
    const status     = statusMap[rawStatus] ?? rawStatus.toUpperCase()
    const duration   = typeof result.duration === 'number' ? `${(result.duration / 1000).toFixed(2)}s` : '—'
    const timestamp  = result.startTime ? new Date(result.startTime).toISOString() : new Date().toISOString()

    // human-readable actual result (strip ANSI codes from Playwright error messages)
    let actualResult
    if (rawStatus === 'passed')  actualResult = 'Test passed as expected'
    else if (rawStatus === 'skipped') actualResult = 'Skipped — missing credentials'
    else {
      const msg = stripAnsi(result.errors?.[0]?.message ?? '')
      actualResult = msg ? `FAILED: ${msg.split('\n')[0].slice(0, 80)}` : 'Test failed'
    }

    return {
      id,
      description: spec.title.replace(/^E2E-\d+:\s*/, '').trim(),
      input:          meta.input          ?? '—',
      expectedResult: meta.expectedResult ?? '—',
      actualResult,
      status,
      duration,
      timestamp,
    }
  })
}

// Escape a value for CSV — wrap in quotes and escape internal quotes.
function csvCell(value) {
  const str = String(value ?? '').replace(/"/g, '""')
  return `"${str}"`
}

/**
 * Convert rows to a CSV string.
 * In browser context triggers a file download; in Node writes to disk.
 *
 * @param {Array<object>} rows
 * @param {string} filename
 */
export async function exportToCSV(rows, filename = 'regression-log.csv') {
  const headers = ['Test ID', 'Description', 'Input', 'Expected Result', 'Actual Result', 'Status', 'Duration', 'Timestamp']
  const lines   = [
    headers.map(csvCell).join(','),
    ...rows.map((r) =>
      [r.id, r.description, r.input, r.expectedResult, r.actualResult, r.status, r.duration, r.timestamp]
        .map(csvCell).join(',')
    ),
  ]
  const csv = lines.join('\n')

  if (typeof window !== 'undefined') {
    // browser: trigger file download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url  = URL.createObjectURL(blob)
    const a    = Object.assign(document.createElement('a'), { href: url, download: filename })
    a.click()
    URL.revokeObjectURL(url)
  } else {
    // Node.js: write to file
    const { writeFileSync } = await import('fs')
    writeFileSync(filename, csv, 'utf8')
    console.log(`CSV written → ${filename}`)
  }
}

/**
 * Convert rows to a Markdown table string.
 * Headers: Test ID | Description | Input | Expected | Actual | Pass/Fail | Duration
 *
 * @param {Array<object>} rows
 * @returns {string}
 */
export function exportToMarkdownTable(rows) {
  const headers = ['Test ID', 'Description', 'Input', 'Expected', 'Actual', 'Pass/Fail', 'Duration']
  const sep     = headers.map(() => '---')

  const escape  = (s) => String(s ?? '').replace(/\|/g, '\\|')

  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...rows.map((r) =>
      `| ${[r.id, r.description, r.input, r.expectedResult, r.actualResult, r.status, r.duration].map(escape).join(' | ')} |`
    ),
  ]
  return lines.join('\n')
}
