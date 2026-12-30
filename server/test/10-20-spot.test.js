import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { startApp } from './app.js'
import { createHubDouble } from './hub-double.js'

const hub = createHubDouble()
let app

describe('[10-20] spot a rare creature, and list the trophies', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    hub.reset()
    await app.reset()
    await app.login()
  })

  it('[10-20] spot: asks the hub, may retry, and answers with its trophy', async () => {
    const res = await app.api('POST', '/wilderness/5/spot')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body, hub.answers['POST /wilderness/5/spot'])
    assert.equal(
      hub.askedFor('POST /wilderness/5/spot')?.retry,
      true,
      'Spotting twice gives one trophy: retry it.'
    )
  })

  it('[10-20] spot: a refusal from the hub is passed on, and no trophy is kept', async () => {
    const res = await app.api('POST', '/wilderness/2/spot')
    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, 'not_spottable')
    assert.deepEqual((await app.api('GET', '/trophies')).body, { trophies: [] })
  })

  it('[10-20] trophies: one per species, in the form TrophyRecord, oldest first', async () => {
    await app.api('POST', '/wilderness/5/spot')
    hub.answers['POST /wilderness/5/spot'] = {
      ...hub.answers['POST /wilderness/5/spot'],
      at: '2026-10-10T11:30:00Z',
      new: false,
    }
    await app.api('POST', '/wilderness/5/spot')
    hub.answers['POST /wilderness/6/spot'] = {
      speciesId: 'irrbloss',
      near: 'Kebnekaise',
      at: '2026-10-09T08:00:00Z',
      new: true,
    }
    await app.api('POST', '/wilderness/6/spot')
    const res = await app.api('GET', '/trophies')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body, {
      trophies: [
        { speciesId: 'irrbloss', near: 'Kebnekaise', at: '2026-10-09T08:00:00.000Z' },
        { speciesId: 'stjarnuggla', near: 'Lake Vättern', at: '2026-10-10T11:00:00.000Z' },
      ],
    })
  })

  it('[10-20] trophies: listed from your own database when the hub is down', async () => {
    await app.api('POST', '/wilderness/5/spot')
    hub.down = true
    const res = await app.api('GET', '/trophies')
    assert.equal(res.status, 200)
    assert.equal(res.body.trophies.length, 1)
  })

  it('[10-20] trophies: each user has their own', async () => {
    await app.api('POST', '/wilderness/5/spot')
    await app.api('POST', '/auth/register', {
      username: 'second',
      password: 'secret123',
      reserveName: 'Second Glen',
    })
    await app.login('second', 'secret123')
    assert.deepEqual((await app.api('GET', '/trophies')).body, { trophies: [] })
  })
})
