import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { hubUnavailable } from '../src/errors.js'
import { startApp } from './app.js'

// The route GET /leaderboard with a stand-in for the hub: it answers as the hub does, and counts what it was asked.
const board = {
  reserveId: 'r-7f3a91',
  computedAt: '2026-11-09T08:00:00.000Z',
  windowHours: 168,
  reserves: [
    {
      reserveId: 'r-7f3a91',
      name: 'Valley of Mists',
      status: 'active',
      location: { lat: 56.9, lon: 14.8 },
      stats: { creatures: 7 },
      ranks: { overall: 1 },
      score: 1,
    },
  ],
  creatures: { strongest: [], oldest: [] },
}
let asked, down
const hub = {
  async request(method, path) {
    asked.push(`${method} ${path}`)
    if (down) {
      throw hubUnavailable()
    }
    return board
  },
}
let app

describe('[06-40] GET /leaderboard', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    asked = []
    down = false
    await app.reset()
  })

  it('[06-40] asks the hub and passes the leaderboard on, with our id for the first user', async () => {
    await app.login()
    const res = await app.api('GET', '/leaderboard')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body, board)
    assert.deepEqual(asked, ['GET /leaderboard'])
  })

  it('[06-40] keeps one answer for all users, and gives null to a user the server does not ping', async () => {
    await app.login()
    await app.api('GET', '/leaderboard')
    await app.api('POST', '/auth/register', {
      username: 'second',
      password: 'secret123',
      reserveName: 'Second Glen',
    })
    await app.login('second', 'secret123')
    const res = await app.api('GET', '/leaderboard')
    assert.equal(res.status, 200)
    assert.equal(res.body.reserveId, null)
    assert.deepEqual(res.body.reserves, board.reserves)
    assert.ok(asked.length <= 1, `the hub was asked ${asked.length} times`)
  })

  it('[06-40] needs a login', async () => {
    assert.equal((await app.api('GET', '/leaderboard')).status, 401)
  })
})

// A new app has an empty cache: the hub is down at the first call.
describe('[06-40] GET /leaderboard when the hub is down', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())

  it('[06-40] is a 503, and the failure is not kept: the next call asks the hub again', async () => {
    asked = []
    down = true
    await app.reset()
    await app.login()
    const res = await app.api('GET', '/leaderboard')
    assert.equal(res.status, 503)
    assert.equal(res.body.error.code, 'hub_unavailable')
    down = false
    assert.equal((await app.api('GET', '/leaderboard')).status, 200)
    assert.deepEqual(asked, ['GET /leaderboard', 'GET /leaderboard'])
  })
})
