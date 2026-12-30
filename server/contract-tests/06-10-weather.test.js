import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import {
  Client,
  adopt,
  advance,
  errorOf,
  features,
  loggedIn,
  reset,
  schemaErrors,
  setWeather,
} from './lib.js'

describe('[06-10] weather', async () => {
  const supported = (await features().catch(() => [])).includes('weather')

  beforeEach(() => reset())

  it('[06-10] GET /weather needs a login', { skip: !supported }, async () => {
    assert.equal((await new Client().get('/weather')).status, 401)
  })

  it(
    '[06-10] the default weather follows the schema and uses the reserve location',
    { skip: !supported },
    async () => {
      const client = await loggedIn()
      const res = await client.get('/weather')
      assert.equal(res.status, 200)
      assert.deepEqual(schemaErrors('Weather', res.body), [])
      assert.deepEqual(res.body.location, (await client.get('/reserve')).body.location)
      assert.equal(res.body.observedAt, '2026-10-10T12:00:00.000Z')
    }
  )

  it(
    '[06-10] /__weather fixes the weather and the source says test',
    { skip: !supported },
    async () => {
      await setWeather('snow', -3.5, 7)
      const res = await (await loggedIn()).get('/weather')
      assert.deepEqual(
        [res.body.condition, res.body.temperatureC, res.body.windMs, res.body.source],
        ['snow', -3.5, 7, 'test']
      )
      assert.deepEqual(schemaErrors('Weather', res.body), [])
    }
  )

  it('[06-10] observedAt follows the simulation clock', { skip: !supported }, async () => {
    await setWeather('rain', 8)
    const client = await loggedIn()
    await advance(90)
    assert.equal((await client.get('/weather')).body.observedAt, '2026-10-10T13:30:00.000Z')
  })

  it(
    '[06-10] unavailable gives 503 with Retry-After, and a new fixed weather lifts it',
    { skip: !supported },
    async () => {
      const client = await loggedIn()
      await new Client().post('/__weather', { unavailable: true })
      const res = await client.get('/weather')
      assert.equal(res.status, 503)
      assert.equal(errorOf(res), 'weather_unavailable')
      assert.ok(Number(res.headers.get('retry-after')) > 0)
      await setWeather('clear', 15)
      assert.equal((await client.get('/weather')).status, 200)
    }
  )

  it(
    '[06-10] reset puts the weather back and the simulation never fails on weather',
    { skip: !supported },
    async () => {
      const client = await loggedIn()
      const { id } = await adopt(client, 'lindorm', 1)
      await setWeather('rain', 10)
      await new Client().post('/__weather', { unavailable: true })
      await advance(60)
      // GET /weather is 503 but creatures still work, with the last fixed weather (rate 5).
      assert.equal((await client.get('/weather')).status, 503)
      assert.equal((await client.get(`/creatures/${id}`)).body.hunger, 55)
      await reset()
      const again = await loggedIn()
      assert.equal((await again.get('/weather')).body.source, 'mock')
    }
  )

  it('[06-10] the hook rejects a wrong shape', async () => {
    for (const body of [
      {},
      { condition: 'hail', temperatureC: 1, windMs: 1 },
      { condition: 'rain' },
    ]) {
      assert.equal((await new Client().post('/__weather', body)).status, 400, JSON.stringify(body))
    }
  })
})
