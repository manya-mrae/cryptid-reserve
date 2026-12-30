// npm run progress: runs each issue's test file and prints which issues are done.
// Test files are named NN-SS-<name>.test.js. An issue without a test file is marked "manual".
// npm run progress [filter ...]: with a filter such as 01-40 or 01 only those issues are run, and each test is listed
// under its issue (a failing one with the first line of its error).
// Exit code 1 while a required issue with tests is failing. Also writes progress.json (for CI and the grader).
import { spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { junitArgs } from './junit.js'
import { reportStatus } from './report-check.js'
import { testLines } from './test-lines.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const issues = JSON.parse(readFileSync(`${root}src/data/issues.json`, 'utf8'))
const filters = process.argv.slice(2)
const files = readdirSync(`${root}test`).filter((f) => f.endsWith('.test.js'))

// The issues run side by side: each one starts its own test process, so the whole run takes as long as the slowest.
function statusOf(issue) {
  const mine = files.filter((f) => f.startsWith(`${issue}-`))
  if (mine.length === 0) {
    return Promise.resolve({ status: 'manual', tests: [] })
  }
  return new Promise((done) => {
    const args = ['--test', ...junitArgs(`client-${issue}`), ...mine.map((f) => `test/${f}`)]
    const run = spawn(process.execPath, args, { cwd: root })
    let output = ''
    run.stdout.on('data', (chunk) => (output += chunk))
    run.stderr.on('data', (chunk) => (output += chunk))
    run.on('close', (code) =>
      done({ status: code === 0 ? 'done' : 'failing', tests: testLines(output) })
    )
  })
}

const chosen = issues.filter(
  (i) => filters.length === 0 || filters.some((x) => i.issue.startsWith(x))
)
if (chosen.length === 0) {
  console.log(
    `No issue matches ${filters.join(', ')}. Use an issue such as 01-40 or a week such as 01.`
  )
  process.exit(2)
}
const rows = await Promise.all(chosen.map(async (i) => ({ ...i, ...(await statusOf(i.issue)) })))
const mark = { done: '✔ done', failing: '✘ failing', manual: '· manual' }
// An optional issue that is not done is not an error.
const label = (row) => (row.status === 'failing' && !row.required ? '· not done' : mark[row.status])
for (const row of rows) {
  console.log(
    `${row.issue}  ${row.required ? 'required' : 'optional'}  ${label(row).padEnd(10)} ${row.title}`
  )
  if (filters.length > 0) {
    for (const test of row.tests) {
      console.log(`    ${test}`)
    }
  }
}
const required = rows.filter((r) => r.required && r.status !== 'manual')
console.log(
  `\n${required.filter((r) => r.status === 'done').length}/${required.length} required issues with tests are done${filters.length > 0 ? ` (of those you asked for)` : ''}.`
)
const optional = rows.filter((r) => !r.required && r.status !== 'manual')
if (optional.length > 0) {
  console.log(
    `${optional.filter((r) => r.status === 'done').length}/${optional.length} optional issues with tests are done.`
  )
}
const untested = rows.filter((r) => !r.required && r.status === 'manual').length
if (untested > 0) {
  console.log(
    `${untested} optional ${untested === 1 ? 'issue has' : 'issues have'} no tests; read ${untested === 1 ? 'its' : 'their'} issue page${untested === 1 ? '' : 's'} to see when you are done.`
  )
}
// The weekly reports live in report/ next to client/. They are checked for "filled in", never for content.
let reportMissing = false
if (existsSync(`${root}../report`)) {
  console.log()
  for (const week of [...new Set(chosen.map((i) => i.issue.slice(0, 2)))]) {
    if (existsSync(`${root}../report/week${week}.md`) || Number(week) <= 6) {
      const report = reportStatus(`${root}../report/week${week}.md`)
      console.log(
        `report/week${week}.md  ${report.ok ? '✔ written' : '✘ not yet'}  ${report.message}`
      )
      reportMissing ||= !report.ok
    }
  }
}
// A run for some issues only writes the file when asked to (PROGRESS_OUT, used by the submission job), so that the
// full progress.json that the client page reads is not replaced by a part of it.
if (filters.length === 0 || process.env.PROGRESS_OUT) {
  writeFileSync(
    `${root}${process.env.PROGRESS_OUT ?? 'progress.json'}`,
    JSON.stringify(
      rows.map(({ tests, ...row }) => row),
      null,
      2
    )
  )
}
// REQUIRE_REPORTS=1 (set by the submission job) makes an unwritten report fail the run, like a failing issue.
const reportsFail = reportMissing && process.env.REQUIRE_REPORTS === '1'
process.exit(required.some((r) => r.status === 'failing') || reportsFail ? 1 : 0)
