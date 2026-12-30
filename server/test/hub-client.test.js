import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import pino from 'pino'
import { createHubClient } from '../src/hub/client.js'

const hub = { url: 'http://hub', token: 't' }
const answer = (status, data) => ({ status, text: async () => (data ? JSON.stringify(data) : '') })
const log = pino({ level: 'silent' })

describe('hub client', () => {
  it('sends the token and returns the data', async () => {
    let seen
    const client = createHubClient({
      hub,
      log,
      fetchFn: async (url, options) => ((seen = { url, options }), answer(200, { ok: 1 })),
    })
    assert.deepEqual(await client.request('GET', '/atlas'), { ok: 1 })
    assert.equal(seen.url, 'http://hub/hub/v1/atlas')
    assert.equal(seen.options.headers.Authorization, 'Bearer t')
  })

  it('tries a read again and gives up with hub_unavailable', async () => {
    let calls = 0
    const client = createHubClient({
      hub,
      log,
      fetchFn: async () => (calls++, answer(500)),
    })
    await assert.rejects(client.request('GET', '/atlas'), { status: 503, code: 'hub_unavailable' })
    assert.equal(calls, 3)
  })

  it('does not repeat a post unless told to', async () => {
    let calls = 0
    const client = createHubClient({
      hub,
      log,
      fetchFn: async () => {
        calls++
        throw new Error('network')
      },
    })
    await assert.rejects(client.request('POST', '/wilderness', {}), { code: 'hub_unavailable' })
    assert.equal(calls, 1)
  })

  it('passes on the hub own answers', async () => {
    const client = createHubClient({
      hub,
      log,
      fetchFn: async () => answer(409, { error: { code: 'already_caught', message: 'late' } }),
    })
    await assert.rejects(client.request('POST', '/x', {}), { status: 409, code: 'already_caught' })
  })

  it('treats a refused token like an outage', async () => {
    const client = createHubClient({ hub, log, fetchFn: async () => answer(401) })
    await assert.rejects(client.request('GET', '/atlas'), { code: 'hub_unavailable' })
  })
})
