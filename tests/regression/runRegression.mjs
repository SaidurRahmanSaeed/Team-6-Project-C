/**
 * runRegression.mjs
 *
 * Orchestrates the regression suite:
 *   1. Runs Playwright (single worker) against tests/regression/
 *      → playwright.config.js json reporter writes regression-log.json automatically
 *   2. Reads regression-log.json
 *   3. Generates regression-log.csv and regression-log.md
 *   4. Prints summary + Markdown table
 *
 * Usage: node tests/regression/runRegression.mjs
 */

import { spawnSync }  from 'child_process'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'
import { config } from 'dotenv'

import {
  generateTestResultsTable,
  exportToCSV,
  exportToMarkdownTable,
} from '../../src/utils/exportTestResults.js'

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env.local') })

const ROOT      = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const JSON_FILE = resolve(ROOT, 'tests/regression/regression-log.json')
const CSV_FILE  = resolve(ROOT, 'tests/regression/regression-log.csv')
const MD_FILE   = resolve(ROOT, 'tests/regression/regression-log.md')

console.log('=== EventFlow Regression Suite ===')
console.log(`Started: ${new Date().toISOString()}\n`)

// Run playwright using config's reporters (html + json → regression-log.json).
// --workers=1 avoids the Windows multi-process fork issue.
// stdio: inherit lets playwright print its normal progress table to the terminal.
const pw = spawnSync(
  'npx',
  ['playwright', 'test', 'tests/regression/', '--workers=1'],
  {
    cwd:     ROOT,
    shell:   true,
    stdio:   'inherit',
    timeout: 300_000,
  }
)

if (!existsSync(JSON_FILE)) {
  console.error('\nERROR: regression-log.json was not created by the Playwright run.')
  console.error('Ensure playwright.config.js has the json reporter configured.')
  process.exit(1)
}

// Read the JSON file written by playwright's json reporter
let report
try {
  report = JSON.parse(readFileSync(JSON_FILE, 'utf8'))
} catch {
  console.error('\nERROR: Could not parse regression-log.json — it may be empty or malformed.')
  process.exit(1)
}

const rows = generateTestResultsTable(report)

// Export CSV
await exportToCSV(rows, CSV_FILE)

// Export Markdown
const timestamp = new Date().toISOString()
const md = exportToMarkdownTable(rows)
const mdContent = `# Regression Log\n\n_Generated: ${timestamp}_\n\n${md}\n`
writeFileSync(MD_FILE, mdContent, 'utf8')
console.log(`\nMarkdown written → ${MD_FILE}`)

// Summary
const passed  = rows.filter((r) => r.status === 'PASS').length
const failed  = rows.filter((r) => r.status === 'FAIL').length
const skipped = rows.filter((r) => r.status === 'SKIP').length

console.log('\n=== Summary ===')
console.log(`  PASS:    ${passed}`)
console.log(`  FAIL:    ${failed}`)
console.log(`  SKIP:    ${skipped}`)
console.log(`  Total:   ${rows.length}`)
console.log(`  At:      ${timestamp}`)

console.log('\n=== Markdown Table (copy into university report) ===\n')
console.log(md)

process.exit(pw.status ?? (failed > 0 ? 1 : 0))
