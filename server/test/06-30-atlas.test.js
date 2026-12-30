import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { hubUnavailable } from '../src/errors.js'
import { startApp } from './app.js'

// The route GET /atlas with a stand-in for the hub: it answers as the hub does, and remembers what it was asked.
const reserves = [
  {
    reserveId: 'r-7f3a91',
    name: 'Valley of Mists',
    status: 'active',
    location: { lat: 56.9, lon: 14.8 },
    lastSeenAt: '2026-10-10T12:00:00Z',
    creatures: [],
  },
]
let asked, down
const hub = {
  async request(method, path) {
    asked.push(`${method} ${path}`)
    if (down) {
      throw hubUnavailable()
    }
    return { reserveId: 'r-7f3a91', reserves }
  },
}
let app

describe('[06-30] GET /atlas', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    asked = []
    down = false
    await app.reset()
  })

  it('[06-30] asks the hub and passes the reserves on, with our id for the first user', async () => {
    await app.login()
    const res = await app.api('GET', '/atlas')
    assert.equal(res.status, 200)
    assert.deepEqual(asked, ['GET /atlas'])
    assert.deepEqual(res.body, { reserveId: 'r-7f3a91', reserves })
  })

  it('[06-30] gives null to a user whose reserve the server does not ping', async () => {
    await app.api('POST', '/auth/register', {
      username: 'second',
      password: 'secret123',
      reserveName: 'Second Glen',
    })
    await app.login('second', 'secret123')
    const res = await app.api('GET', '/atlas')
    assert.equal(res.status, 200)
    assert.equal(res.body.reserveId, null)
    assert.deepEqual(res.body.reserves, reserves)
  })

  it('[06-30] is a 503 when the hub is down, and needs a login', async () => {
    await app.login()
    down = true
    const res = await app.api('GET', '/atlas')
    assert.equal(res.status, 503)
    assert.equal(res.body.error.code, 'hub_unavailable')
    await app.logout()
    assert.equal((await app.api('GET', '/atlas')).status, 401)
  })
})
