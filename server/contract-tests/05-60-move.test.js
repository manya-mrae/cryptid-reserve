import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { adopt, errorOf, features, loggedIn, reset, setWeather } from './lib.js'

describe('[05-60] move (optional feature move)', async () => {
  const supported = (await features().catch(() => [])).includes('move')
  beforeEach(async () => {
    await reset()
    await setWeather('clear', 15)
  })

  it('[05-60] without the feature a habitatId in PATCH is 400', { skip: supported }, async () => {
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    assert.equal((await client.patch(`/creatures/${id}`, { habitatId: 3 })).status, 400)
  })

  describe('with the feature', { skip: !supported }, () => {
    it('[05-60] moves to a suitable habitat and updates both counts', async () => {
      const client = await loggedIn()
      const { id } = await adopt(client, 'lindorm', 1)
      const res = await client.patch(`/creatures/${id}`, { habitatId: 3 })
      assert.equal(res.status, 200)
      assert.equal(res.body.habitatId, 3)
      assert.equal((await client.get('/habitats/1')).body.creatureCount, 0)
      assert.equal((await client.get('/habitats/3')).body.creatureCount, 1)
    })

    it('[05-60] name and habitat can change together; the name is checked first', async () => {
      const client = await loggedIn()
      const { id } = await adopt(client, 'lindorm', 1)
      const ok = await client.patch(`/creatures/${id}`, { name: 'Moved', habitatId: 3 })
      assert.deepEqual([ok.body.name, ok.body.habitatId], ['Moved', 3])
      const bad = await client.patch(`/creatures/${id}`, { name: 'a', habitatId: 99 })
      assert.equal(errorOf(bad), 'invalid_name')
    })

    it('[05-60] the same rules as adoption, in the same order', async () => {
      const client = await loggedIn()
      const { id } = await adopt(client, 'nacken', 2)
      const go = (habitatId) => client.patch(`/creatures/${id}`, { habitatId })
      assert.equal(errorOf(await go(99)), 'unknown_habitat')
      assert.equal(errorOf(await go(3)), 'wrong_habitat')
      await adopt(client, 'lindorm', 1, 'Hot')
      assert.equal(errorOf(await go(1)), 'incompatible_species')
      for (const n of ['A', 'B', 'C']) await adopt(client, 'lindorm', 1, `Hot${n}`)
      assert.equal(errorOf(await go(1)), 'habitat_full', 'full is checked before incompatible')
      assert.equal((await client.get(`/creatures/${id}`)).body.habitatId, 2)
    })

    it('[05-60] moving to the habitat it already lives in is allowed, also when full', async () => {
      const client = await loggedIn()
      const names = ['One', 'Two', 'Three']
      for (const name of names) await adopt(client, 'backahast', 2, name)
      const [first] = (await client.get('/creatures')).body
      const res = await client.patch(`/creatures/${first.id}`, { habitatId: 2 })
      assert.equal(res.status, 200)
      assert.equal(res.body.habitatId, 2)
    })

    it('[05-60] a full target is habitat_full and the creature stays', async () => {
      const client = await loggedIn()
      for (const name of ['One', 'Two', 'Three']) await adopt(client, 'backahast', 2, name)
      const mover = await adopt(client, 'backahast', 3, 'Mover')
      const res = await client.patch(`/creatures/${mover.id}`, { habitatId: 2 })
      assert.equal(errorOf(res), 'habitat_full')
      assert.equal((await client.get(`/creatures/${mover.id}`)).body.habitatId, 3)
    })
  })
})
