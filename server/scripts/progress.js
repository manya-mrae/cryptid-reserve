// npm run progress [filter ...]: which server issues are done, judged by their tests.
// Unit tests are test/NN-SS-*.test.js, contract tests are contract-tests/NN-SS-*.test.js (they run against your server
// started in TEST_MODE, so MongoDB must be up: npm run db). With a filter such as 04-30 or 04 each test is listed.
// Exit code 1 while a required issue with tests is failing, or (with REQUIRE_REPORTS=1) a report is not written.
// Also writes progress.json (for CI and the grader).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { junitArgs } from '../../client/scripts/junit.js'
import { reportStatus } from '../../client/scripts/report-check.js'
import { testLines } from '../../client/scripts/test-lines.js'

const root = fileURLToPath(new URL('..', import.meta.url))
// Read ../.env so MONGO_PORT reaches the tests that use the database (variables already set win), as npm test does.
try {
  process.loadEnvFile(`${root}../.env`)
} catch {
  // no .env: the tests use their defaults
}
const issues = JSON.parse(readFileSync(`${root}issues.json`, 'utf8'))
const filters = process.argv.slice(2)
const chosen = issues.filter(
  (i) => filters.length === 0 || filters.some((x) => i.issue.startsWith(x))
)
if (chosen.length === 0) {
  console.log(
    `No server issue matches ${filters.join(', ')}. Use an issue such as 04-30 or a week such as 04.`
  )
  process.exit(2)
}

const list = (dir) => (existsSync(`${root}${dir}`) ? readdirSync(`${root}${dir}`) : [])
const unitFiles = list('test').filter((f) => /^\d\d-\d\d-.*\.test\.js$/.test(f))
const hasContract = chosen.some((i) =>
  list('contract-tests').some((f) => f.startsWith(`${i.issue}-`))
)

function unitLines(issue) {
  const mine = unitFiles.filter((f) => f.startsWith(`${issue}-`))
  if (mine.length === 0) return Promise.resolve([])
  return new Promise((done) => {
    const args = ['--test', ...junitArgs(`server-${issue}`), ...mine.map((f) => `test/${f}`)]
    const run = spawn(process.execPath, args, { cwd: root })
    let output = ''
    run.stdout.on('data', (c) => (output += c))
    run.stderr.on('data', (c) => (output += c))
    run.on('close', () => done(testLines(output)))
  })
}

// One run for all contract tests: it starts your server once.
let contract = []
if (hasContract) {
  const run = spawnSync(
    process.execPath,
    [`${root}scripts/contract.mjs`, '--raw', ...chosen.map((i) => i.issue)],
    { cwd: root, encoding: 'utf8' }
  )
  contract = testLines(`${run.stdout}${run.stderr}`)
}

const rows = []
for (const i of chosen) {
  const tag = `[${i.issue}]`
  const tests = [...(await unitLines(i.issue)), ...contract.filter((l) => l.includes(tag))]
  const hasTests =
    tests.length > 0 ||
    unitFiles.some((f) => f.startsWith(`${i.issue}-`)) ||
    list('contract-tests').some((f) => f.startsWith(`${i.issue}-`))
  // An issue whose tests could not run at all (no server, no database) is failing, not manual. A test "without the
  // feature" passes also on a server that skipped the issue, so it alone does not make the issue done.
  const counted = tests.filter((l) => !l.includes('without the feature'))
  const status = !hasTests
    ? 'manual'
    : counted.length > 0 && tests.every((l) => l.startsWith('✔'))
      ? 'done'
      : 'failing'
  rows.push({ ...i, status, tests })
}
const mark = { done: '✔ done', failing: '✘ failing', manual: '· manual' }
// An optional issue that is not done is not an error.
const label = (row) => (row.status === 'failing' && !row.required ? '· not done' : mark[row.status])
for (const row of rows) {
  console.log(
    `${row.issue}  ${row.required ? 'required' : 'optional'}  ${label(row).padEnd(10)} ${row.title}`
  )
  if (filters.length > 0) {
    for (const test of row.tests) console.log(`    ${test}`)
  }
}
if (hasContract && contract.length === 0) {
  console.log(
    '\nThe contract tests did not run. Is MongoDB up (npm run db)? npm test -- 04-10 shows why.'
  )
}
const required = rows.filter((r) => r.required && r.status !== 'manual')
console.log(
  `\n${required.filter((r) => r.status === 'done').length}/${required.length} required issues with tests are done${filters.length > 0 ? ' (of those you asked for)' : ''}.`
)
const optional = rows.filter((r) => !r.required && r.status !== 'manual')
if (optional.length > 0) {
  console.log(
    `${optional.filter((r) => r.status === 'done').length}/${optional.length} optional issues with tests are done.`
  )
}
// The weekly reports live in report/ next to server/. They are checked for "filled in", never for content.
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
