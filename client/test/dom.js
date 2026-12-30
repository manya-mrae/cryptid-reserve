// Shared setup for DOM tests: a fake browser (happy-dom) and a scripted fetch.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

if (!globalThis.document) {
  const nodeAbortSignal = AbortSignal
  GlobalRegistrator.register({ url: 'http://localhost/' })
  // happy-dom's AbortSignal.timeout keeps its timer alive, so a test that makes a request would wait out the whole
  // request timeout (8 s) before node:test exits. Node's own timer does not hold the process open.
  globalThis.AbortSignal.timeout = (ms) => nodeAbortSignal.timeout(ms)
}

/** Replace fetch with answers from a table: { 'GET /species': body, 'POST /creatures': [422, body] }. Returns the call log. */
export function fakeFetch(table) {
  const calls = []
  globalThis.fetch = async (url, init = {}) => {
    const key = `${init.method ?? 'GET'} ${String(url).replace('/api', '')}`
    calls.push({ key, body: init.body ? JSON.parse(init.body) : undefined })
    const answer = table[key]
    if (answer === undefined) {
      return new Response(
        JSON.stringify({ error: { code: 'not_found', message: `No fake for ${key}` } }),
        { status: 404 }
      )
    }
    const [status, body] =
      Array.isArray(answer) && typeof answer[0] === 'number' ? answer : [200, answer]
    return new Response(body === null ? null : JSON.stringify(body), { status })
  }
  return calls
}

export const tick = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Import the files an issue creates. If one is missing the test file would crash with a stack trace, so a
 * single failing test names the missing file instead and null is returned (the caller skips the rest).
 */
export async function need(issue, ...paths) {
  const found = []
  for (const path of paths) {
    try {
      found.push(await import(path))
    } catch (error) {
      const file = path.replace('../', '')
      if (error.code !== 'ERR_MODULE_NOT_FOUND' || !error.message.includes(file)) {
        throw error
      }
      describe(`[${issue}]`, () => test(`${file} is missing`, () => assert.fail(`Create ${file}`)))
      return null
    }
  }
  return found
}
