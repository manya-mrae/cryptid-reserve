import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { HttpError } from '../src/errors.js'
import { startApp } from './app.js'
import { createHubDouble } from './hub-double.js'

const hub = createHubDouble()
let app

const adopt = async (name) =>
  (await app.api('POST', '/creatures', { name, speciesId: 'nacken', habitatId: 2 })).body

describe('[10-30] let one of your creatures out', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    hub.reset()
    await app.reset()
    await app.login()
  })

  it('[10-30] let out: tells the hub about the creature, answers its wildId, and the creature is gone', async () => {
    const mine = await adopt('Alva')
    const res = await app.api('POST', '/wilderness', { creatureId: mine.id })
    assert.equal(res.status, 201)
    assert.deepEqual(res.body, { wildId: 12 })
    assert.deepEqual(hub.askedFor('POST /wilderness')?.body, {
      name: 'Alva',
      speciesId: 'nacken',
      strength: 0,
      bornAt: '2026-10-10T12:00:00.000Z',
    })
    assert.deepEqual((await app.api('GET', '/creatures')).body, [])
  })

  it('[10-30] let out: is not retried, since a lost answer could let the creature out twice', async () => {
    const mine = await adopt('Alva')
    await app.api('POST', '/wilderness', { creatureId: mine.id })
    assert.equal(hub.askedFor('POST /wilderness')?.retry, false)
  })

  it("[10-30] let out: an unknown or someone else's creature is 404, and the hub is not asked", async () => {
    const mine = await adopt('Alva')
    assert.equal((await app.api('POST', '/wilderness', { creatureId: 999 })).status, 404)
    await app.api('POST', '/auth/register', {
      username: 'second',
      password: 'secret123',
      reserveName: 'Second Glen',
    })
    await app.login('second', 'secret123')
    assert.equal((await app.api('POST', '/wilderness', { creatureId: mine.id })).status, 404)
    assert.equal((await app.api('POST', '/wilderness', {})).status, 400)
    assert.deepEqual(hub.calls(), [])
  })

  it('[10-30] let out: when the hub refuses, the creature stays in your reserve', async () => {
    const mine = await adopt('Alva')
    hub.answers['POST /wilderness'] = new HttpError(
      422,
      'release_limit',
      'At most five out at once.'
    )
    const res = await app.api('POST', '/wilderness', { creatureId: mine.id })
    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, 'release_limit')
    const left = (await app.api('GET', '/creatures')).body
    assert.equal(
      left.length,
      1,
      'The creature was removed although the hub said no: remove it only after the hub has answered.'
    )
  })
})
