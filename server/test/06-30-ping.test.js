import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import pino from 'pino'
import { createClock, TEST_START } from '../src/clock.js'
import { connectDb } from '../src/db.js'
import { pingState } from '../src/hub/ping.js'
import { createReserve } from '../src/reserve.js'
import { seed } from '../src/seed.js'
import { forgetWeather } from '../src/simulation/weather.js'
import { testDbUri } from './mongo-uri.js'

// pingState against a database of its own (the tests empty it), on the MongoDB from .env (npm run db).
const uri = process.env.UNIT_MONGODB_URI ?? testDbUri('cryptid_unit_tests_ping')
const HOUR = 3_600_000
// Overcast and 10 C: no species gets what it likes, so every hunger grows by 5 an hour.
const overcast = {
  condition: 'overcast',
  temperatureC: 10,
  windMs: 4,
  observedAt: '2026-10-10T15:00:00Z',
  source: 'test',
}
let client, db, ctx

describe('[06-30] what the ping tells the hub', () => {
  before(async () => {
    ;({ client, db } = await connectDb(uri, pino({ level: 'silent' }), { attempts: 1 }))
  })
  after(() => client?.close())
  beforeEach(async () => {
    forgetWeather()
    await seed(db, { kind: 'demo', now: TEST_START })
    ctx = {
      db,
      clock: createClock({ frozen: true, start: new Date(TEST_START.getTime() + 3 * HOUR) }),
      getWeather: async () => overcast,
      config: { fixedWeather: { condition: 'clear', temperatureC: 15, windMs: 2 } },
    }
  })

  it('[06-30] tells the name, the place and the weather, and nothing more of the weather', async () => {
    const state = await pingState(ctx)
    assert.equal(state.name, 'Valley of Mists')
    assert.deepEqual(state.location, { lat: 56.9, lon: 14.8 })
    assert.deepEqual(state.weather, { condition: 'overcast', temperatureC: 10, windMs: 4 })
  })

  it('[06-30] brings each creature up to date three hours later, without storing it', async () => {
    const state = await pingState(ctx)
    assert.equal(state.creatures.length, 7)
    assert.deepEqual(state.creatures[0], {
      name: 'Brann',
      speciesId: 'lindorm',
      strength: 8,
      mood: 'restless',
      ageDays: 12,
    })
    // Ask was 55 and calm; three hours of 5 make 70, restless, and the three hours were cared for.
    const ask = state.creatures.find((c) => c.name === 'Ask')
    assert.deepEqual(ask, {
      name: 'Ask',
      speciesId: 'lindorm',
      strength: 6,
      mood: 'restless',
      ageDays: 2,
    })
    assert.equal((await db.collection('creatures').findOne({ name: 'Ask' })).hunger60, 55 * 60)
  })

  it("[06-30] is about the first user's reserve, whoever else has one", async () => {
    await createReserve(db, { userId: 2, name: 'Second Glen', location: { lat: 59.3, lon: 18.1 } })
    await db.collection('creatures').insertOne({
      id: 99,
      reserveId: 2,
      name: 'Other',
      speciesId: 'nacken',
      habitatId: 5,
      hunger60: 0,
      careMinutes: 0,
      createdAt: TEST_START,
      updatedAt: TEST_START,
    })
    const state = await pingState(ctx)
    assert.equal(state.name, 'Valley of Mists')
    assert.ok(!state.creatures.some((c) => c.name === 'Other'))
  })
})
