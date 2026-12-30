import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { Client, errorOf, operations, reset, schemaErrors } from './lib.js'

describe('[04-10] request flow', () => {
  before(() => reset())

  it('[04-10] GET /health answers 200 with status ok', async () => {
    const res = await new Client().get('/health')
    assert.equal(res.status, 200)
    assert.equal(res.body.status, 'ok')
  })

  it('[04-10] GET /info follows the Info schema and says testMode', async () => {
    const res = await new Client().get('/info')
    assert.equal(res.status, 200)
    assert.deepEqual(schemaErrors('Info', res.body), [])
    assert.equal(res.body.testMode, true)
    assert.equal(res.body.storage, 'database')
  })

  it('[04-10] errors use the Error schema', async () => {
    const res = await new Client().get('/reserve')
    assert.equal(res.status, 401)
    assert.deepEqual(schemaErrors('Error', res.body), [])
    assert.equal(errorOf(res), 'unauthorized')
  })

  it('[04-10] not logged in with a broken body is 401, not 400', async () => {
    const res = await new Client().request('PATCH', '/reserve', undefined, { raw: '{' })
    assert.equal(res.status, 401)
  })

  it('[04-10] an unknown path is 401 when not logged in', async () => {
    assert.equal((await new Client().get('/nothing-here')).status, 401)
  })

  it('[04-10] every operation that is not public answers 401 without a login', async () => {
    const client = new Client()
    const protectedOps = operations().filter((op) => !op.isPublic)
    assert.ok(protectedOps.length > 10, 'the contract should have many protected operations')
    for (const { method, path } of protectedOps) {
      const res = await client.request(method, path.replace(/\{\w+\}/g, '1'))
      assert.equal(res.status, 401, `${method} ${path} should be protected`)
    }
  })
})
