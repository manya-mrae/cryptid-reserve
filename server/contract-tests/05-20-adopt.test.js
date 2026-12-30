import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { Client, adopt, errorOf, loggedIn, reset, schemaErrors } from './lib.js'

const post = (client, body) => client.post('/creatures', body)

describe('[05-20] adopt', () => {
  beforeEach(() => reset())

  it('[05-20] 201 with a Creature, Location header and hunger 50', async () => {
    const client = await loggedIn()
    const res = await post(client, { name: 'Alva', speciesId: 'nacken', habitatId: 2 })
    assert.equal(res.status, 201)
    assert.deepEqual(schemaErrors('Creature', res.body), [])
    assert.deepEqual(
      { ...res.body, id: undefined },
      {
        id: undefined,
        name: 'Alva',
        speciesId: 'nacken',
        habitatId: 2,
        hunger: 50,
        mood: 'calm',
        strength: 0,
        ageDays: 0,
      }
    )
    assert.equal(res.headers.get('location'), `/api/creatures/${res.body.id}`)
    assert.equal((await client.get(`/creatures/${res.body.id}`)).status, 200)
  })

  it('[05-20] the habitat creature count follows', async () => {
    const client = await loggedIn()
    await adopt(client, 'nacken', 2)
    assert.equal((await client.get('/habitats/2')).body.creatureCount, 1)
  })

  it('[05-20] shape errors are 400', async () => {
    const client = await loggedIn()
    for (const body of [
      {},
      { name: 'Alva', speciesId: 'nacken' },
      { name: 'Alva', speciesId: 'nacken', habitatId: '2' },
      { name: 'Alva', speciesId: 'nacken', habitatId: 1.5 },
      { name: 5, speciesId: 'nacken', habitatId: 2 },
      { name: 'Alva', speciesId: 'nacken', habitatId: 2, extra: 1 },
    ]) {
      assert.equal((await post(client, body)).status, 400, JSON.stringify(body))
    }
  })

  it('[05-20] name length 2 to 30 gives invalid_name, boundaries accepted', async () => {
    const client = await loggedIn()
    for (const name of ['a', 'x'.repeat(31)]) {
      const res = await post(client, { name, speciesId: 'nacken', habitatId: 2 })
      assert.equal(res.status, 422)
      assert.equal(errorOf(res), 'invalid_name')
    }
    assert.equal(
      (await post(client, { name: 'ab', speciesId: 'nacken', habitatId: 2 })).status,
      201
    )
    const long = { name: 'x'.repeat(30), speciesId: 'nacken', habitatId: 2 }
    assert.equal((await post(client, long)).status, 201)
  })

  it('[05-20] unknown species is unknown_species', async () => {
    const client = await loggedIn()
    const res = await post(client, { name: 'Alva', speciesId: 'dragon', habitatId: 2 })
    assert.equal(res.status, 422)
    assert.equal(errorOf(res), 'unknown_species')
  })

  it('[05-20] a habitat that does not exist, or belongs to someone else, is unknown_habitat', async () => {
    const client = await loggedIn()
    const res = await post(client, { name: 'Alva', speciesId: 'nacken', habitatId: 99 })
    assert.equal(res.status, 422)
    assert.equal(errorOf(res), 'unknown_habitat')
    const other = new Client()
    await other.post('/auth/register', { username: 'zed', password: 'secret', reserveName: 'Zed' })
    const stolen = await post(other, { name: 'Alva', speciesId: 'nacken', habitatId: 2 })
    assert.equal(errorOf(stolen), 'unknown_habitat')
  })

  it('[05-20] a full habitat is habitat_full (lake holds 3)', async () => {
    const client = await loggedIn()
    for (const name of ['One', 'Two', 'Three']) {
      await adopt(client, 'backahast', 2, name)
    }
    const res = await post(client, { name: 'Four', speciesId: 'backahast', habitatId: 2 })
    assert.equal(res.status, 422)
    assert.equal(errorOf(res), 'habitat_full')
  })

  it('[05-20] the last place is never given twice (several adoptions at the same moment)', async () => {
    const client = await loggedIn()
    await adopt(client, 'backahast', 2, 'One')
    const answers = await Promise.all(
      ['Two', 'Three', 'Four', 'Five'].map((name) =>
        post(client, { name, speciesId: 'backahast', habitatId: 2 })
      )
    )
    const created = answers.filter((a) => a.status === 201).length
    assert.ok(created <= 2, `${created} adoptions succeeded, the lake holds 3 and has 1`)
    for (const a of answers.filter((a) => a.status !== 201)) {
      assert.equal(errorOf(a), 'habitat_full')
    }
    const habitat = await client.get('/habitats/2')
    assert.ok(habitat.body.creatureCount <= 3)
  })

  it('[05-20] species that do not tolerate each other are incompatible_species, both ways', async () => {
    const client = await loggedIn()
    await adopt(client, 'lindorm', 1)
    const res = await post(client, { name: 'Alva', speciesId: 'nacken', habitatId: 1 })
    assert.equal(res.status, 422)
    assert.equal(errorOf(res), 'incompatible_species')
    await reset()
    const again = await loggedIn()
    await adopt(again, 'nacken', 1)
    assert.equal(
      errorOf(await post(again, { name: 'Alva', speciesId: 'lindorm', habitatId: 1 })),
      'incompatible_species'
    )
  })

  it('[05-20] a species in the wrong type of habitat is wrong_habitat', async () => {
    const client = await loggedIn()
    const res = await post(client, { name: 'Alva', speciesId: 'nacken', habitatId: 3 })
    assert.equal(res.status, 422)
    assert.equal(errorOf(res), 'wrong_habitat')
  })

  it('[05-20] the 422 rules run in order and nothing is created when one fails', async () => {
    const client = await loggedIn()
    const bad = { name: 'a', speciesId: 'dragon', habitatId: 99 }
    assert.equal(errorOf(await post(client, bad)), 'invalid_name')
    assert.equal(errorOf(await post(client, { ...bad, name: 'Alva' })), 'unknown_species')
    assert.equal(
      errorOf(await post(client, { ...bad, name: 'Alva', speciesId: 'nacken' })),
      'unknown_habitat'
    )
    // full beats incompatible beats wrong habitat: fill the forest (5) with skogsra, then a nacken
    for (let i = 0; i < 5; i++) await adopt(client, 'skogsra', 3, `Skog${i}`)
    assert.equal(
      errorOf(await post(client, { name: 'Alva', speciesId: 'nacken', habitatId: 3 })),
      'habitat_full'
    )
    assert.equal((await client.get('/creatures')).body.length, 5)
  })

  it('[05-20] ids are never reused after a release', async () => {
    const client = await loggedIn()
    const a = await adopt(client, 'nacken', 2)
    await client.delete(`/creatures/${a.id}`)
    const b = await adopt(client, 'nacken', 2)
    assert.ok(b.id > a.id)
  })
  it('[05-20] the list is oldest first and every creature follows the schema', async () => {
    const client = await loggedIn()
    const a = await adopt(client, 'lindorm', 1, 'First')
    const b = await adopt(client, 'skogsra', 3, 'Second')
    const res = await client.get('/creatures')
    assert.deepEqual(
      res.body.map((c) => c.id),
      [a.id, b.id]
    )
    for (const creature of res.body) {
      assert.deepEqual(schemaErrors('Creature', creature), [])
    }
  })

  it('[05-20] GET /creatures/{id} returns one creature; unknown or non-integer ids are 404', async () => {
    const client = await loggedIn()
    const first = await adopt(client, 'lindorm', 1, 'Solo')
    const res = await client.get(`/creatures/${first.id}`)
    assert.equal(res.status, 200)
    assert.equal(res.body.id, first.id)
    for (const id of ['9999', 'abc', '0', '1.5']) {
      const missing = await client.get(`/creatures/${id}`)
      assert.equal(missing.status, 404, id)
      assert.equal(errorOf(missing), 'not_found')
    }
  })

  it('[05-20] creatures are private to their reserve', async () => {
    const owner = await loggedIn()
    const first = await adopt(owner, 'lindorm', 1, 'Solo')
    const other = new Client()
    await other.post('/auth/register', {
      username: 'visitor',
      password: 'secret',
      reserveName: 'Elsewhere',
    })
    assert.deepEqual((await other.get('/creatures')).body, [])
    assert.equal((await other.get(`/creatures/${first.id}`)).status, 404)
    assert.equal((await other.post(`/creatures/${first.id}/feed`)).status, 404)
    assert.equal((await other.delete(`/creatures/${first.id}`)).status, 404)
  })
})
