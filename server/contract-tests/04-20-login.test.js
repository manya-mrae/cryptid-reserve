import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { Client, errorOf, loggedIn, reset, schemaErrors } from './lib.js'

describe('[04-20] login', () => {
  before(() => reset())

  it('[04-20] the seed user owner/owner can log in', async () => {
    const client = new Client()
    const res = await client.post('/auth/login', { username: 'owner', password: 'owner' })
    assert.equal(res.status, 200)
    assert.deepEqual(schemaErrors('User', res.body), [])
    assert.deepEqual(res.body, { id: 1, username: 'owner', reserveName: 'Valley of Mists' })
  })

  it('[04-20] the session cookie is HttpOnly and SameSite=Lax with a path and an age', async () => {
    const res = await new Client().post('/auth/login', { username: 'owner', password: 'owner' })
    assert.match(res.setCookie, /^session=[^;]+/)
    assert.match(res.setCookie, /HttpOnly/i)
    assert.match(res.setCookie, /SameSite=Lax/i)
    assert.match(res.setCookie, /Path=\//i)
    assert.match(res.setCookie, /Max-Age=86400/i)
  })

  it('[04-20] wrong password and unknown user are both 401', async () => {
    for (const body of [
      { username: 'owner', password: 'nope' },
      { username: 'nobody', password: 'owner' },
    ]) {
      const res = await new Client().post('/auth/login', body)
      assert.equal(res.status, 401)
      assert.equal(errorOf(res), 'unauthorized')
    }
  })

  it('[04-20] a login body with a missing, unknown or mistyped field is 400', async () => {
    for (const body of [
      { username: 'owner' },
      { username: 'owner', password: 'owner', extra: 1 },
      { username: 5, password: 'owner' },
    ]) {
      const res = await new Client().post('/auth/login', body)
      assert.equal(res.status, 400, JSON.stringify(body))
    }
  })

  it('[04-20] GET /auth/me needs the cookie and returns the user', async () => {
    assert.equal((await new Client().get('/auth/me')).status, 401)
    const client = await loggedIn()
    const res = await client.get('/auth/me')
    assert.equal(res.status, 200)
    assert.equal(res.body.username, 'owner')
  })

  it('[04-20] a made-up cookie is 401', async () => {
    const client = new Client()
    client.cookie = 'not-a-token'
    assert.equal((await client.get('/auth/me')).status, 401)
  })

  it('[04-20] logout is 204 and clears the cookie, also when nobody is logged in', async () => {
    assert.equal((await new Client().post('/auth/logout')).status, 204)
    const client = await loggedIn()
    const res = await client.post('/auth/logout')
    assert.equal(res.status, 204)
    assert.match(res.setCookie, /Max-Age=0|Expires=Thu, 01 Jan 1970/i)
    assert.equal((await client.get('/auth/me')).status, 401)
  })

  it('[04-20] /__reset invalidates tokens issued before it', async () => {
    const client = await loggedIn()
    await reset()
    assert.equal((await client.get('/auth/me')).status, 401)
  })

  it('[04-20] logged in with a body that is not JSON is 400', async () => {
    const client = await loggedIn()
    const res = await client.request('PATCH', '/reserve', undefined, { raw: '{' })
    assert.equal(res.status, 400)
    assert.equal(errorOf(res), 'bad_request')
  })

  it('[04-20] a path id that is not an integer is 404, never 400', async () => {
    const client = await loggedIn()
    for (const id of ['abc', '1.5', '-1', '0', '1e3']) {
      const res = await client.get(`/habitats/${id}`)
      assert.equal(res.status, 404, id)
      assert.equal(errorOf(res), 'not_found')
    }
  })

  it('[04-20] an unknown path is 404 when logged in', async () => {
    const client = await loggedIn()
    const res = await client.get('/nothing-here')
    assert.equal(res.status, 404)
    assert.equal(errorOf(res), 'not_found')
  })
})
