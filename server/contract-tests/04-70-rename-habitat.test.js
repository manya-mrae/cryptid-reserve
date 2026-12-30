import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { errorOf, features, loggedIn, reset, schemaErrors } from './lib.js'

describe('[04-70] rename a habitat (optional feature habitat-rename)', async () => {
  before(() => reset())
  const supported = (await features().catch(() => [])).includes('habitat-rename')

  it('[04-70] PATCH /habitats/{id} without the feature is 404', { skip: supported }, async () => {
    const client = await loggedIn()
    assert.equal((await client.patch('/habitats/1', { name: 'Newname' })).status, 404)
  })

  describe('with the feature', { skip: !supported }, () => {
    it('[04-70] renames the habitat and keeps type, description and capacity', async () => {
      const client = await loggedIn()
      const before = (await client.get('/habitats/1')).body
      const res = await client.patch('/habitats/1', { name: 'Deep Bog' })
      assert.equal(res.status, 200)
      assert.deepEqual(schemaErrors('Habitat', res.body), [])
      assert.deepEqual(res.body, { ...before, name: 'Deep Bog' })
      assert.equal((await client.get('/habitats')).body[0].name, 'Deep Bog')
    })

    it('[04-70] empty body, unknown or mistyped field is 400; bad name is 422; unknown id is 404', async () => {
      const client = await loggedIn()
      for (const body of [{}, { type: 'lake' }, { name: 5 }, { name: 'Okay', capacity: 9 }]) {
        assert.equal((await client.patch('/habitats/1', body)).status, 400, JSON.stringify(body))
      }
      for (const name of ['a', 'x'.repeat(41)]) {
        const res = await client.patch('/habitats/1', { name })
        assert.equal(res.status, 422)
        assert.equal(errorOf(res), 'invalid_name')
      }
      assert.equal((await client.patch('/habitats/99', { name: 'Okay' })).status, 404)
    })
    it('[04-70] shape (400) is checked before the path id (404)', async () => {
      const client = await loggedIn()
      const res = await client.patch('/habitats/99', {})
      assert.equal(res.status, 400)
    })
  })
})
