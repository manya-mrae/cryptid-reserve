import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { Client, errorOf, features, loggedIn, reset } from './lib.js'

describe('[04-60] place the reserve (optional feature relocate)', async () => {
  before(() => reset())
  const supported = (await features().catch(() => [])).includes('relocate')

  it('[04-60] PUT /reserve/location without the feature is 404', { skip: supported }, async () => {
    const client = await loggedIn()
    assert.equal((await client.put('/reserve/location', { lat: 60, lon: 15 })).status, 404)
  })

  describe('with the feature', { skip: !supported }, () => {
    it('[04-60] stores the location and returns it', async () => {
      const client = await loggedIn()
      const res = await client.put('/reserve/location', { lat: 59.3, lon: 18.1 })
      assert.equal(res.status, 200)
      assert.deepEqual(res.body, { lat: 59.3, lon: 18.1 })
      assert.deepEqual((await client.get('/reserve')).body.location, { lat: 59.3, lon: 18.1 })
    })

    it('[04-60] rounds to one decimal before storing', async () => {
      const client = await loggedIn()
      const res = await client.put('/reserve/location', { lat: 57.04, lon: 14.86 })
      assert.deepEqual(res.body, { lat: 57, lon: 14.9 })
      assert.deepEqual((await client.get('/reserve')).body.location, { lat: 57, lon: 14.9 })
    })

    it('[04-60] outside Sweden is 422 outside_bounds and changes nothing', async () => {
      const client = await loggedIn()
      await client.put('/reserve/location', { lat: 59.3, lon: 18.1 })
      for (const body of [
        { lat: 40, lon: 15 },
        { lat: 60, lon: 5 },
        { lat: 70, lon: 15 },
        { lat: 60, lon: 30 },
      ]) {
        const res = await client.put('/reserve/location', body)
        assert.equal(res.status, 422, JSON.stringify(body))
        assert.equal(errorOf(res), 'outside_bounds')
      }
      assert.deepEqual((await client.get('/reserve')).body.location, { lat: 59.3, lon: 18.1 })
    })

    it('[04-60] bounds are checked on the rounded value', async () => {
      const client = await loggedIn()
      assert.equal((await client.put('/reserve/location', { lat: 55.29, lon: 15 })).status, 200)
      assert.equal((await client.put('/reserve/location', { lat: 55.24, lon: 15 })).status, 422)
    })

    it('[04-60] wrong shape is 400 and no login is 401', async () => {
      const client = await loggedIn()
      for (const body of [{ lat: 60 }, { lat: '60', lon: 15 }, { lat: 60, lon: 15, z: 1 }, {}]) {
        assert.equal(
          (await client.put('/reserve/location', body)).status,
          400,
          JSON.stringify(body)
        )
      }
      assert.equal((await new Client().put('/reserve/location', { lat: 60, lon: 15 })).status, 401)
    })
  })
})
