import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { Client, errorOf, loggedIn, reset, schemaErrors, uniqueName } from './lib.js'

describe('[05-10] read creatures', () => {
  before(() => reset())

  it('[05-10] the seed reserve has no creatures', async () => {
    const client = await loggedIn()
    const res = await client.get('/creatures')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body, [])
  })

  it('[05-10] creatures need a login', async () => {
    assert.equal((await new Client().get('/creatures')).status, 401)
    assert.equal((await new Client().get('/creatures/1')).status, 401)
  })
})

describe('[05-10] demo seed', () => {
  it('[05-10] the demo seed adds 7 valid creatures with hunger between 0 and 90', async () => {
    await reset('demo')
    const client = new Client()
    await client.login()
    const creatures = (await client.get('/creatures')).body
    assert.equal(creatures.length, 7)
    const hungers = creatures.map((c) => c.hunger)
    assert.equal(Math.min(...hungers), 0)
    assert.equal(Math.max(...hungers), 90)
    const counts = (await client.get('/habitats')).body.map((h) => h.creatureCount)
    assert.equal(
      counts.reduce((a, b) => a + b),
      7
    )
    await reset()
    await client.login()
    assert.deepEqual((await client.get('/creatures')).body, [])
  })
})

describe('[05-10] one creature', () => {
  before(() => reset('demo'))
  after(() => reset())

  it('[05-10] the list and each creature follow the contract', async () => {
    const client = await loggedIn()
    const creatures = (await client.get('/creatures')).body
    assert.deepEqual(
      creatures.map((c) => c.id),
      creatures.map((c) => c.id).toSorted((a, b) => a - b)
    )
    for (const creature of creatures) {
      assert.deepEqual(schemaErrors('Creature', creature), [])
      const res = await client.get(`/creatures/${creature.id}`)
      assert.equal(res.status, 200)
      assert.deepEqual(res.body, creature)
    }
  })

  it('[05-10] GET /creatures/{id} is 404 for an id that is not found or not an id', async () => {
    const client = await loggedIn()
    for (const id of ['99999', 'abc']) {
      const res = await client.get(`/creatures/${id}`)
      assert.equal(res.status, 404, id)
      assert.equal(errorOf(res), 'not_found', id)
    }
  })

  it("[05-10] someone else's creature is 404, and their list is empty", async () => {
    const [first] = (await (await loggedIn()).get('/creatures')).body
    const other = new Client()
    await other.post('/auth/register', {
      username: uniqueName(),
      password: 'secret',
      reserveName: 'Other',
    })
    assert.deepEqual((await other.get('/creatures')).body, [])
    assert.equal((await other.get(`/creatures/${first.id}`)).status, 404)
  })
})
