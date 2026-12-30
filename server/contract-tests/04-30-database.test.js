import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { Client, errorOf, reset } from './lib.js'

describe('[04-30] seed state and /__reset', () => {
  it('[04-30] /__reset accepts an empty body and the seeds "empty" and "demo"', async () => {
    for (const body of [undefined, {}, { seed: 'empty' }, { seed: 'demo' }]) {
      const res = await new Client().post('/__reset', body)
      assert.equal(res.status, 204, JSON.stringify(body))
    }
    await reset()
  })

  it('[04-30] /__reset with an unknown seed is 400', async () => {
    const res = await new Client().post('/__reset', { seed: 'bogus' })
    assert.equal(res.status, 400)
    assert.equal(errorOf(res), 'bad_request')
  })
})
