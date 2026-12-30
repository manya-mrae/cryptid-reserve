// npm test [filter ...] [--verbose]: runs the test files. A filter such as 01-40 (an issue) or 01 (a week) keeps the
// files whose name starts with it. The output is one line per test; --verbose gives the full output of the test runner.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { summaryOf, testLines } from '../../client/scripts/test-lines.js'

const root = fileURLToPath(new URL('..', import.meta.url))
// Read ../.env so MONGO_PORT reaches the tests that use the database (variables already set win).
try {
  process.loadEnvFile(`${root}../.env`)
} catch {
  // no .env: the tests use their defaults
}
const args = process.argv.slice(2)
const verbose = args.includes('--verbose')
const filters = args.filter((a) => a !== '--verbose')
const files = readdirSync(`${root}test`)
  .filter((f) => f.endsWith('.test.js'))
  .filter((f) => filters.length === 0 || filters.some((x) => f.startsWith(x)))

// Server and client are filtered separately, and a filter often matches only one of them.
// Two kinds of tests: the unit tests in test/ and the contract tests in contract-tests/ (they start your server and call it over HTTP).
const hasContract =
  existsSync(`${root}contract-tests`) &&
  readdirSync(`${root}contract-tests`).some(
    (f) =>
      /^\d\d-\d\d-.*\.test\.js$/.test(f) &&
      (filters.length === 0 || filters.some((x) => f.startsWith(x)))
  )
let status = 0
if (files.length > 0) {
  const command = ['--test', ...files.map((f) => `test/${f}`)]
  if (verbose) {
    status = spawnSync(process.execPath, command, { cwd: root, stdio: 'inherit' }).status ?? 1
  } else {
    const run = spawnSync(process.execPath, command, { cwd: root, encoding: 'utf8' })
    const output = `${run.stdout}${run.stderr}`
    const lines = testLines(output, { suites: true })
    if (lines.length === 0 && run.status !== 0) {
      // The test files did not even start (a syntax error, for example): show what node says.
      console.log(output)
    } else {
      const { tests, pass, fail } = summaryOf(output)
      console.log(
        `${basename(root.replace(/[\\/]$/, ''))}\n${lines.map((l) => `  ${l}`).join('\n')}`
      )
      console.log(
        `  ${pass} of ${tests} passed${fail > 0 ? `, ${fail} failed (npm test -- --verbose shows the details)` : ''}\n`
      )
    }
    status = run.status ?? 1
  }
}
if (hasContract) {
  const run = spawnSync(process.execPath, [`${root}scripts/contract.mjs`, ...args], {
    stdio: 'inherit',
  })
  status = status || (run.status ?? 1)
}
process.exit(status)
