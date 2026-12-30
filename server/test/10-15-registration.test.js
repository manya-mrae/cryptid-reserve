import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { startApp } from './app.js'

// Your server with REGISTRATION=closed, as on your machine after 10-15. (With it open, the 04-40 tests apply.)
describe('[10-15] registration closed', () => {
  let app
  before(async () => {
    app = await startApp({ env: { REGISTRATION: 'closed' } })
  })
  after(() => app.stop())
  beforeEach(() => app.reset())

  it('[10-15] register answers 403 registration_closed', async () => {
    const res = await app.api('POST', '/auth/register', {
      username: 'alva',
      password: 'secret123',
      reserveName: 'Valley of Mists',
    })
    assert.equal(res.status, 403)
    assert.equal(res.body.error.code, 'registration_closed')
  })

  it('[10-15] the 403 comes before the checks of the body', async () => {
    const res = await app.api('POST', '/auth/register', {})
    assert.equal(
      res.status,
      403,
      'Closed means closed: answer 403 before you look at the body (that would be 400).'
    )
  })

  it('[10-15] no user is created, and logging in still works', async () => {
    await app.api('POST', '/auth/register', {
      username: 'alva',
      password: 'secret123',
      reserveName: 'Valley of Mists',
    })
    assert.equal(
      (await app.api('POST', '/auth/login', { username: 'alva', password: 'secret123' })).status,
      401
    )
    assert.equal(
      (await app.api('POST', '/auth/login', { username: 'owner', password: 'owner' })).status,
      200
    )
  })
})
