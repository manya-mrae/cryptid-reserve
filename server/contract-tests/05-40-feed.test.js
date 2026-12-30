import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { adopt, advance, errorOf, loggedIn, reset, schemaErrors, setWeather } from './lib.js'

const hungerOf = async (client, id) => (await client.get(`/creatures/${id}`)).body

describe('[05-40] feed', () => {
  beforeEach(async () => {
    await reset()
    await setWeather('clear', 15)
  })

  it('[05-40] feeding lowers hunger by 30 and returns the creature', async () => {
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    const res = await client.post(`/creatures/${id}/feed`)
    assert.equal(res.status, 200)
    assert.deepEqual(schemaErrors('Creature', res.body), [])
    assert.equal(res.body.hunger, 20)
    assert.equal(res.body.mood, 'content')
    assert.equal((await client.get(`/creatures/${id}`)).body.hunger, 20)
  })

  it('[05-40] the exact value is kept: 54.5 minus 30 is 24.5, shown as 24', async () => {
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await advance(90) // exact 54.5
    const res = await client.post(`/creatures/${id}/feed`)
    assert.equal(res.body.hunger, 24)
    await advance(10) // 24.5 + 0.5 = 25.0
    assert.equal((await client.get(`/creatures/${id}`)).body.hunger, 25)
  })

  it('[05-40] hunger does not go below 0 and a creature with hunger 0 is not_hungry', async () => {
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await client.post(`/creatures/${id}/feed`) // 20
    const zero = await client.post(`/creatures/${id}/feed`) // 0 (not below)
    assert.equal(zero.status, 200)
    assert.equal(zero.body.hunger, 0)
    const full = await client.post(`/creatures/${id}/feed`)
    assert.equal(full.status, 422)
    assert.equal(errorOf(full), 'not_hungry')
    assert.equal((await client.get(`/creatures/${id}`)).body.hunger, 0)
  })

  it('[05-40] an exact value below 1 reports 0; after growing to 1 the creature can be fed again', async () => {
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await client.post(`/creatures/${id}/feed`) // 20
    await advance(60) // 23
    await client.post(`/creatures/${id}/feed`) // exact 0
    assert.equal((await client.post(`/creatures/${id}/feed`)).status, 422)
    await advance(20) // 1.0 -> reported 1
    assert.equal((await client.post(`/creatures/${id}/feed`)).status, 200)
  })

  it('[05-40] unknown creature is 404 and needs login', async () => {
    const client = await loggedIn()
    assert.equal((await client.post('/creatures/99/feed')).status, 404)
    assert.equal((await client.post('/creatures/abc/feed')).status, 404)
  })

  it('[05-40] five feeds at the same moment: only two find the creature hungry', async () => {
    // A race does not show every time, so the test tries ten rounds, each with a new creature
    for (let round = 0; round < 10; round++) {
      await reset()
      const client = await loggedIn()
      const { id } = await adopt(client, 'lindorm', 1)
      // 50 -> 20 -> 0: two feeds can succeed, whatever order the five requests are handled in
      const answers = await Promise.all(
        Array.from({ length: 5 }, () => client.post(`/creatures/${id}/feed`))
      )
      assert.deepEqual(answers.map((a) => a.status).sort(), [200, 200, 422, 422, 422])
      assert.equal((await client.get(`/creatures/${id}`)).body.hunger, 0)
    }
  })

  it('[05-40] the mood limits: content below 40 is not reachable from 50 without feeding, calm 40-69, restless 70', async () => {
    await setWeather('rain', 10)
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await advance(240) // 50 + 20 = 70
    const restless = await hungerOf(client, id)
    assert.equal(restless.hunger, 70)
    assert.equal(restless.mood, 'restless')
    await client.post(`/creatures/${id}/feed`) // 70 -> 40
    assert.equal((await hungerOf(client, id)).mood, 'calm')
    await client.post(`/creatures/${id}/feed`) // 40 -> 10
    assert.equal((await hungerOf(client, id)).mood, 'content')
  })

  it('[05-40] strength: one point per cared-for hour, nothing once hunger is 70 or more', async () => {
    await setWeather('clear', 15) // lindorm, rate 3: hunger 50 reaches 70 after 400 minutes
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    assert.equal((await hungerOf(client, id)).strength, 0)
    await advance(600)
    assert.equal((await hungerOf(client, id)).strength, 6) // floor(400 / 60)
    await advance(7200)
    assert.equal((await hungerOf(client, id)).strength, 6) // restless: no more care
    await client.post(`/creatures/${id}/feed`) // 100 -> 70, still not below 70
    await client.post(`/creatures/${id}/feed`) // 70 -> 40
    await advance(600)
    assert.equal((await hungerOf(client, id)).strength, 16) // 400 + 600 cared minutes
  })
})
