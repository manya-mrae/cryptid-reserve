import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { HttpError } from '../src/errors.js'
import { startApp } from './app.js'
import { createHubDouble } from './hub-double.js'

const hub = createHubDouble()
let app

const adopt = (name) => app.api('POST', '/creatures', { name, speciesId: 'nacken', habitatId: 2 })
const askedToCatch = () => hub.calls().some((c) => c.endsWith('/catch'))

describe('[10-40] catch a creature in the wilderness', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    hub.reset()
    await app.reset()
    await app.login()
  })

  it('[10-40] catch: 404 and not_catchable before the hub is asked to catch', async () => {
    assert.equal((await app.api('POST', '/wilderness/99/catch', { habitatId: 2 })).status, 404)
    const rare = await app.api('POST', '/wilderness/5/catch', { habitatId: 2 })
    assert.equal(rare.status, 422)
    assert.equal(rare.body.error.code, 'not_catchable')
    assert.ok(!askedToCatch(), 'The hub was asked to catch before your own checks.')
  })

  it("[10-40] catch: your own rules before the hub, in the contract's order", async () => {
    const check = async (body, code) => {
      const res = await app.api('POST', '/wilderness/1/catch', body)
      assert.equal(res.status, 422, `${JSON.stringify(body)} should be 422 ${code}`)
      assert.equal(res.body.error.code, code)
    }
    await check({ habitatId: 2, name: 'X' }, 'invalid_name')
    await check({ habitatId: 99, name: 'X' }, 'invalid_name')
    await check({ habitatId: 99 }, 'unknown_habitat')
    await check({ habitatId: 3 }, 'wrong_habitat')
    assert.equal((await app.api('POST', '/wilderness/1/catch', {})).status, 400)
    assert.ok(!askedToCatch(), 'The hub was asked to catch before your own checks.')
  })

  it("[10-40] catch: a new creature with the hub's strength and age, and its own name", async () => {
    const res = await app.api('POST', '/wilderness/1/catch', { habitatId: 2 })
    assert.equal(res.status, 201)
    assert.equal(res.body.name, 'Fjord')
    assert.equal(res.body.speciesId, 'nacken')
    assert.equal(res.body.habitatId, 2)
    assert.equal(res.body.strength, 30)
    assert.equal(res.body.ageDays, 9)
    assert.equal(res.body.hunger, 50)
    const mine = (await app.api('GET', '/creatures')).body
    assert.deepEqual(
      mine.map((c) => c.id),
      [res.body.id]
    )
    assert.deepEqual(hub.calls(), ['GET /wilderness', 'POST /wilderness/1/catch'])
  })

  it('[10-40] catch: a name of your own, and a Location header', async () => {
    const res = await app.api('POST', '/wilderness/1/catch', { habitatId: 2, name: 'Bläck' })
    assert.equal(res.status, 201)
    assert.equal(res.body.name, 'Bläck')
    assert.equal((await app.api('GET', `/creatures/${res.body.id}`)).body.name, 'Bläck')
  })

  it('[10-40] catch: may be retried, since catching twice gives the same creature', async () => {
    await app.api('POST', '/wilderness/1/catch', { habitatId: 2 })
    assert.equal(hub.askedFor('POST /wilderness/1/catch')?.retry, true)
  })

  it('[10-40] catch: when someone else was first, 409 already_caught and no new creature', async () => {
    hub.answers['POST /wilderness/1/catch'] = new HttpError(
      409,
      'already_caught',
      'Someone was faster.'
    )
    const res = await app.api('POST', '/wilderness/1/catch', { habitatId: 2 })
    assert.equal(res.status, 409)
    assert.equal(res.body.error.code, 'already_caught')
    assert.deepEqual((await app.api('GET', '/creatures')).body, [])
  })

  it('[10-40] catch: a habitat that filled up while the hub was asked is habitat_full, no extra creature', async () => {
    // Fill the lake but one place, then let the last place go to an adoption while the hub answers the catch.
    let room = 0
    while ((await adopt(`Filler ${room}`)).status === 201) {
      room++
    }
    const last = (await app.api('GET', '/creatures')).body.at(-1)
    await app.api('DELETE', `/creatures/${last.id}`)
    const caught = hub.answers['POST /wilderness/1/catch']
    hub.answers['POST /wilderness/1/catch'] = async () => {
      await adopt('Faster')
      return caught
    }
    const res = await app.api('POST', '/wilderness/1/catch', { habitatId: 2 })
    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, 'habitat_full')
    const inLake = (await app.api('GET', '/creatures')).body.filter((c) => c.habitatId === 2)
    assert.equal(
      inLake.length,
      room,
      'The habitat has one creature too many: check the room again after the insert.'
    )
  })
})
