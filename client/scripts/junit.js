// For CI: with JUNIT_DIR set, a test run also writes a JUnit report there, for the merge request's test tab, so the
// tests do not have to run twice. The output on screen is the same spec output as without it.
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

/** Extra arguments for `node --test`: none without JUNIT_DIR, otherwise spec to stdout and JUnit to <name>.xml. */
export function junitArgs(name) {
  const dir = process.env.JUNIT_DIR
  if (!dir) return []
  mkdirSync(dir, { recursive: true })
  return [
    '--test-reporter=spec',
    '--test-reporter-destination=stdout',
    '--test-reporter=junit',
    `--test-reporter-destination=${resolve(dir, `${name}.xml`)}`,
  ]
}
