import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ApiError, onUnauthorized, request } from '../src/services/http.js'

const reply = (status, body) => async () =>
  new Response(body === undefined ? null : JSON.stringify(body), { status })

describe('[02-40] request', () => {
  it('returns parsed JSON and null for 204', async () => {
    assert.deepEqual(await request('GET', '/x', undefined, { fetchFn: reply(200, { a: 1 }) }), {
      a: 1,
    })
    assert.equal(await request('DELETE', '/x', undefined, { fetchFn: reply(204) }), null)
  })

  it('sends JSON with cookies', async () => {
    let seen
    await request(
      'POST',
      '/x',
      { n: 1 },
      { fetchFn: async (url, init) => ((seen = { url, init }), new Response('{}')) }
    )
    assert.equal(seen.url, '/api/x')
    assert.equal(seen.init.credentials, 'include')
    assert.equal(seen.init.body, '{"n":1}')
    assert.equal(seen.init.headers['Content-Type'], 'application/json')
  })

  it("turns the contract's Error into an ApiError", async () => {
    const fetchFn = reply(422, { error: { code: 'habitat_full', message: 'Full.' } })
    await assert.rejects(request('POST', '/x', {}, { fetchFn }), (e) => {
      assert.ok(e instanceof ApiError)
      assert.deepEqual([e.status, e.code, e.message], [422, 'habitat_full', 'Full.'])
      return true
    })
  })

  it('turns an answer that is not JSON into an ApiError with a plain message', async () => {
    const fetchFn = async () => new Response('<h1>Bad gateway</h1>', { status: 502 })
    await assert.rejects(request('GET', '/x', undefined, { fetchFn }), {
      status: 502,
      code: 'unknown',
      message: 'The server answered 502.',
    })
  })

  it('reports a network failure as status 0', async () => {
    const fetchFn = async () => {
      throw new TypeError('fetch failed')
    }
    await assert.rejects(request('GET', '/x', undefined, { fetchFn }), {
      status: 0,
      code: 'network',
    })
  })

  it('calls the 401 handlers, but not for a failed login', async () => {
    let calls = 0
    const off = onUnauthorized(() => calls++)
    const fetchFn = reply(401, { error: { code: 'unauthorized', message: 'No.' } })
    await assert.rejects(request('GET', '/creatures', undefined, { fetchFn }))
    await assert.rejects(request('POST', '/auth/login', {}, { fetchFn }))
    off()
    assert.equal(calls, 1)
  })
})
