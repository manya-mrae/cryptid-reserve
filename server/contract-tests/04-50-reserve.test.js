import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { Client, uniqueName, catalog, errorOf, loggedIn, reset, schemaErrors } from './lib.js'

const valid = () => ({ username: uniqueName(), password: 'secret', reserveName: 'Bog Hollow' })

describe('[04-50] reserve, habitats and species', () => {
  before(() => reset())

  it('[04-50] GET /reserve follows the Reserve schema', async () => {
    const client = await loggedIn()
    const res = await client.get('/reserve')
    assert.equal(res.status, 200)
    assert.deepEqual(schemaErrors('Reserve', res.body), [])
  })

  it('[04-50] PATCH /reserve renames, and /auth/me follows', async () => {
    const client = await loggedIn()
    const res = await client.patch('/reserve', { name: 'Misty Valley' })
    assert.equal(res.status, 200)
    assert.equal(res.body.name, 'Misty Valley')
    assert.equal((await client.get('/reserve')).body.name, 'Misty Valley')
    assert.equal((await client.get('/auth/me')).body.reserveName, 'Misty Valley')
  })

  it('[04-50] PATCH /reserve: empty body and unknown field are 400, a bad name is 422', async () => {
    const client = await loggedIn()
    assert.equal((await client.patch('/reserve', {})).status, 400)
    assert.equal((await client.patch('/reserve', { name: 'Okay', location: {} })).status, 400)
    assert.equal((await client.patch('/reserve', { name: 5 })).status, 400)
    for (const name of ['a', 'x'.repeat(41)]) {
      const res = await client.patch('/reserve', { name })
      assert.equal(res.status, 422)
      assert.equal(errorOf(res), 'invalid_name')
    }
  })

  it('[04-50] GET /habitats lists the three habitats with data from the catalog', async () => {
    const client = await loggedIn()
    const res = await client.get('/habitats')
    assert.equal(res.status, 200)
    assert.equal(res.body.length, 3)
    for (const habitat of res.body) {
      assert.deepEqual(schemaErrors('Habitat', habitat), [])
      const type = catalog.habitatTypes.find((t) => t.id === habitat.type)
      assert.equal(habitat.capacity, type.capacity)
      assert.equal(habitat.description, type.description)
    }
  })

  it('[04-50] GET /habitats/{id} returns one habitat, and 404 for another id or user', async () => {
    const client = await loggedIn()
    const res = await client.get('/habitats/2')
    assert.equal(res.status, 200)
    assert.equal(res.body.name, 'Fjällsjön')
    const missing = await client.get('/habitats/99')
    assert.equal(missing.status, 404)
    assert.equal(errorOf(missing), 'not_found')
  })

  it('[04-50] habitats and reserve need a login', async () => {
    for (const path of ['/reserve', '/habitats', '/habitats/1']) {
      assert.equal((await new Client().get(path)).status, 401, path)
    }
  })

  it('[04-50] GET /species is public and lists the four species of the catalog', async () => {
    const res = await new Client().get('/species')
    assert.equal(res.status, 200)
    for (const expected of catalog.species) {
      const found = res.body.find((s) => s.id === expected.id)
      assert.deepEqual(found, expected, expected.id)
      assert.deepEqual(schemaErrors('Species', found), [])
    }
    assert.ok(res.body.length >= 4)
  })

  it('[04-50] a body that is JSON but not an object is 400', async () => {
    const client = await loggedIn()
    for (const raw of ['[]', '"x"', '5', 'null']) {
      const res = await client.request('PATCH', '/reserve', undefined, { raw })
      assert.equal(res.status, 400, raw)
    }
  })

  it('[04-50] /__reset gives the seed state: owner, reserve, three habitats, no creatures', async () => {
    await reset()
    const client = new Client()
    await client.login()
    const reserve = await client.get('/reserve')
    assert.deepEqual(reserve.body, { name: 'Valley of Mists', location: { lat: 56.9, lon: 14.8 } })
    const habitats = await client.get('/habitats')
    assert.deepEqual(
      habitats.body.map((h) => [h.id, h.name, h.type, h.creatureCount]),
      [
        [1, 'Mossmyren', 'bog', 0],
        [2, 'Fjällsjön', 'lake', 0],
        [3, 'Granskogen', 'forest', 0],
      ]
    )
  })

  it('[04-50] /__reset restarts ids so the next user is 2 and habitats continue at 4', async () => {
    await reset()
    const client = new Client()
    const res = await client.post('/auth/register', {
      username: 'second',
      password: 'secret',
      reserveName: 'Second',
    })
    assert.equal(res.body.id, 2)
    const habitats = await client.get('/habitats')
    assert.deepEqual(
      habitats.body.map((h) => h.id),
      [4, 5, 6]
    )
  })

  it('[04-50] the new reserve has the given name, a valid location and three habitats', async () => {
    const client = new Client()
    await client.post('/auth/register', valid())
    const reserve = await client.get('/reserve')
    assert.equal(reserve.body.name, 'Bog Hollow')
    assert.deepEqual(schemaErrors('Reserve', reserve.body), [])
    const { lat, lon } = reserve.body.location
    assert.ok(lat >= 55.3 && lat <= 69.1 && lon >= 10.9 && lon <= 24.2, 'inside Sweden')
    assert.equal(Math.round(lat * 10) / 10, lat, 'lat has one decimal')
    assert.equal(Math.round(lon * 10) / 10, lon, 'lon has one decimal')
    const habitats = await client.get('/habitats')
    assert.deepEqual(
      habitats.body.map((h) => [h.name, h.type]),
      [
        ['Mossmyren', 'bog'],
        ['Fjällsjön', 'lake'],
        ['Granskogen', 'forest'],
      ]
    )
  })

  it("[04-50] two users never see each other's reserve and habitats", async () => {
    const a = new Client()
    const b = new Client()
    await a.post('/auth/register', { ...valid(), reserveName: 'Alpha' })
    await b.post('/auth/register', { ...valid(), reserveName: 'Beta' })
    assert.equal((await a.get('/reserve')).body.name, 'Alpha')
    assert.equal((await b.get('/reserve')).body.name, 'Beta')
    const ids = (await a.get('/habitats')).body.map((h) => h.id)
    for (const id of ids) {
      assert.equal((await b.get(`/habitats/${id}`)).status, 404)
    }
  })
})
