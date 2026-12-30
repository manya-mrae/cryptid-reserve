import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { adopt, advance, errorOf, loggedIn, reset, setWeather } from './lib.js'

describe('[05-50] rename and release', () => {
  beforeEach(async () => {
    await reset()
    await setWeather('clear', 15)
  })

  it('[05-50] PATCH name renames and keeps everything else', async () => {
    const client = await loggedIn()
    const before = await adopt(client, 'lindorm', 1, 'Old')
    await advance(120)
    const res = await client.patch(`/creatures/${before.id}`, { name: 'New' })
    assert.equal(res.status, 200)
    assert.equal(res.body.name, 'New')
    assert.equal(res.body.habitatId, 1)
    assert.equal(res.body.hunger, 56)
  })

  it('[05-50] rename does not change hunger (the clock keeps running)', async () => {
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await advance(60)
    await client.patch(`/creatures/${id}`, { name: 'Renamed' })
    await advance(60)
    assert.equal((await client.get(`/creatures/${id}`)).body.hunger, 56)
  })

  it('[05-50] empty body, unknown or mistyped field is 400; bad name is 422; unknown id is 404', async () => {
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    for (const body of [{}, { speciesId: 'nacken' }, { name: 5 }, { hunger: 0 }]) {
      assert.equal((await client.patch(`/creatures/${id}`, body)).status, 400, JSON.stringify(body))
    }
    for (const name of ['a', 'x'.repeat(31)]) {
      const res = await client.patch(`/creatures/${id}`, { name })
      assert.equal(res.status, 422)
      assert.equal(errorOf(res), 'invalid_name')
    }
    assert.equal((await client.patch('/creatures/99', { name: 'Okay' })).status, 404)
    assert.equal((await client.patch('/creatures/99', {})).status, 400, 'shape before id')
  })

  it('[05-50] DELETE releases the creature and frees the place', async () => {
    const client = await loggedIn()
    for (const name of ['One', 'Two', 'Three']) await adopt(client, 'backahast', 2, name)
    const [first] = (await client.get('/creatures')).body
    const res = await client.delete(`/creatures/${first.id}`)
    assert.equal(res.status, 204)
    assert.equal((await client.get(`/creatures/${first.id}`)).status, 404)
    assert.equal((await client.get('/habitats/2')).body.creatureCount, 2)
    assert.equal((await client.delete(`/creatures/${first.id}`)).status, 404)
    await adopt(client, 'backahast', 2, 'Four')
  })
})
