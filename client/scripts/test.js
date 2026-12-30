// npm test [filter ...] [--verbose]: runs the test files. A filter such as 01-40 (an issue) or 01 (a week) keeps the
// files whose name starts with it. The output is one line per test; --verbose gives the full output of the test runner.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { summaryOf, testLines } from '../../client/scripts/test-lines.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const args = process.argv.slice(2)
const verbose = args.includes('--verbose')
const filters = args.filter((a) => a !== '--verbose')
const files = readdirSync(`${root}test`)
  .filter((f) => f.endsWith('.test.js'))
  .filter((f) => filters.length === 0 || filters.some((x) => f.startsWith(x)))

// Server and client are filtered separately, and a filter often matches only one of them.
if (files.length === 0) {
  process.exit(0)
}
const command = ['--test', ...files.map((f) => `test/${f}`)]
if (verbose) {
  process.exit(spawnSync(process.execPath, command, { cwd: root, stdio: 'inherit' }).status ?? 1)
}
const run = spawnSync(process.execPath, command, { cwd: root, encoding: 'utf8' })
const output = `${run.stdout}${run.stderr}`
const lines = testLines(output, { suites: true })
if (lines.length === 0 && run.status !== 0) {
  // The test files did not even start (a syntax error, for example): show what node says.
  console.log(output)
} else {
  const { tests, pass, fail } = summaryOf(output)
  console.log(`${basename(root.replace(/[\\/]$/, ''))}\n${lines.map((l) => `  ${l}`).join('\n')}`)
  console.log(
    `  ${pass} of ${tests} passed${fail > 0 ? `, ${fail} failed (npm test -- --verbose shows the details)` : ''}\n`
  )
}
process.exit(run.status ?? 1)
