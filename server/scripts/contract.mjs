// npm run test:contract [-- 04-10 ...] [--verbose]
// Starts your server with TEST_MODE=1 on a spare port and its own database (the tests wipe it, so it is never the one you
// develop against), runs the contract tests, and stops the server. A filter such as 04-10 (an issue) or 04 (a week) keeps
// the test files whose name starts with it. MongoDB must be running (npm run db). The server's own log is shown only
// with --verbose (a 500 from an unfinished issue would otherwise fill the test output with the server's error log).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { junitArgs } from '../../client/scripts/junit.js'
import { summaryOf, testLines } from '../../client/scripts/test-lines.js'
import { testDbUri } from '../test/mongo-uri.js'

const args = process.argv.slice(2)
const verbose = args.includes('--verbose')
const raw = args.includes('--raw') // the test runner's own output, for scripts/progress.js
const filters = args.filter((a) => !a.startsWith('--'))

const serverDir = fileURLToPath(new URL('..', import.meta.url))
// In your repo the tests are in server/contract-tests; in the teacher's reference server they are in teacher/contract-tests.
const testsUrl = existsSync(new URL('../contract-tests/', import.meta.url))
  ? new URL('../contract-tests/', import.meta.url)
  : new URL('../../../contract-tests/', import.meta.url)
const testsDir = fileURLToPath(testsUrl)
const files = readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.js') && !f.startsWith('hub-'))
  .filter((f) => filters.length === 0 || filters.some((x) => f.startsWith(x)))
if (files.length === 0) {
  if (!raw) console.log(`No contract tests match ${filters.join(' ')}.`)
  process.exit(0)
}

// Read ../.env so MONGO_PORT reaches the runner too (variables already set win).
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
} catch {
  // no .env: the defaults below are used
}

const port = process.env.CONTRACT_PORT ?? '3077'
const base = `http://127.0.0.1:${port}`
const mongodbUri = process.env.CONTRACT_MONGODB_URI ?? testDbUri('cryptid_contract_tests')

const server = spawn('node', ['--env-file-if-exists=../.env', 'src/index.js'], {
  cwd: serverDir,
  env: {
    ...process.env,
    TEST_MODE: '1',
    API_PORT: port,
    MONGODB_URI: mongodbUri,
    LOG_LEVEL: 'error',
  },
  stdio: verbose && !raw ? ['ignore', 'inherit', 'inherit'] : 'ignore',
})
let exited = false
server.on('exit', () => (exited = true))

async function waitForServer() {
  for (let i = 0; i < 60 && !exited; i++) {
    try {
      await fetch(`${base}/api/health`) // any answer means it is up (before 04-10 it is a 404)
      return true
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
  return false
}

let code = 1
if (await waitForServer()) {
  const command = ['--test', '--test-concurrency=1', ...junitArgs('contract'), ...files]
  const env = { ...process.env, BASE_URL: base }
  if (verbose && !raw) {
    code = await new Promise((resolve) =>
      spawn(process.execPath, command, { cwd: testsDir, env, stdio: 'inherit' }).on('exit', resolve)
    )
  } else {
    const run = spawnSync(process.execPath, command, { cwd: testsDir, env, encoding: 'utf8' })
    const output = `${run.stdout}${run.stderr}`
    const lines = testLines(output, { suites: true })
    if (raw) {
      console.log(output)
    } else if (lines.length === 0 && run.status !== 0) {
      console.log(output)
    } else {
      const { tests, pass, fail } = summaryOf(output)
      console.log(`contract tests\n${lines.map((l) => `  ${l}`).join('\n')}`)
      console.log(
        `  ${pass} of ${tests} passed${fail > 0 ? `, ${fail} failed (npm run test:contract -- --verbose shows the details)` : ''}\n`
      )
    }
    code = run.status ?? 1
  }
} else {
  console.error(
    exited
      ? `The server stopped at start-up (database ${mongodbUri}). Run npm run test:contract -- --verbose to see why (is MongoDB up? npm run db).`
      : 'The server did not answer.'
  )
}
server.kill('SIGTERM')
process.exit(code)
