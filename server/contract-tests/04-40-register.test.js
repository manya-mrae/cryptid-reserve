import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { Client, errorOf, reset, schemaErrors, uniqueName } from './lib.js'

const valid = () => ({ username: uniqueName(), password: 'secret', reserveName: 'Bog Hollow' })

describe('[04-40] register', () => {
  before(() => reset())

  it('[04-40] registering creates the user, logs them in and returns the User', async () => {
    const client = new Client()
    const body = valid()
    const res = await client.post('/auth/register', body)
    assert.equal(res.status, 201)
    assert.deepEqual(schemaErrors('User', res.body), [])
    assert.equal(res.body.username, body.username)
    assert.equal(res.body.reserveName, 'Bog Hollow')
    assert.match(res.setCookie, /HttpOnly/i)
    assert.equal((await client.get('/auth/me')).body.id, res.body.id)
  })

  it('[04-40] the new user can log in with the password', async () => {
    const body = valid()
    await new Client().post('/auth/register', body)
    const res = await new Client().post('/auth/login', {
      username: body.username,
      password: body.password,
    })
    assert.equal(res.status, 200)
  })

  it('[04-40] a taken username is 409 username_taken', async () => {
    const body = valid()
    await new Client().post('/auth/register', body)
    const res = await new Client().post('/auth/register', body)
    assert.equal(res.status, 409)
    assert.equal(errorOf(res), 'username_taken')
    assert.equal(
      (await new Client().post('/auth/register', { ...valid(), username: 'owner' })).status,
      409
    )
  })

  it('[04-40] value rules give 422 with the right code', async () => {
    const cases = [
      [{ username: 'a' }, 'invalid_username'],
      [{ username: 'x'.repeat(31) }, 'invalid_username'],
      [{ password: 'abc' }, 'invalid_password'],
      [{ password: 'x'.repeat(101) }, 'invalid_password'],
      [{ reserveName: 'a' }, 'invalid_name'],
      [{ reserveName: 'x'.repeat(41) }, 'invalid_name'],
    ]
    for (const [change, code] of cases) {
      const res = await new Client().post('/auth/register', { ...valid(), ...change })
      assert.equal(res.status, 422, JSON.stringify(change))
      assert.equal(errorOf(res), code)
    }
  })

  it('[04-40] boundary lengths are accepted', async () => {
    const res = await new Client().post('/auth/register', {
      username: 'zz',
      password: 'abcd',
      reserveName: 'ab',
    })
    assert.ok([201, 409].includes(res.status), String(res.status))
    const long = await new Client().post('/auth/register', {
      username: uniqueName('L').padEnd(30, 'z').slice(0, 30),
      password: 'p'.repeat(100),
      reserveName: 'n'.repeat(40),
    })
    assert.equal(long.status, 201)
  })

  it('[04-40] the 422 rules run in order: username, password, name, then 409', async () => {
    const all = { username: 'a', password: 'b', reserveName: 'c' }
    assert.equal(errorOf(await new Client().post('/auth/register', all)), 'invalid_username')
    assert.equal(
      errorOf(await new Client().post('/auth/register', { ...all, username: 'owner' })),
      'invalid_password'
    )
    assert.equal(
      errorOf(
        await new Client().post('/auth/register', { ...all, username: 'owner', password: 'secret' })
      ),
      'invalid_name'
    )
    assert.equal(
      errorOf(
        await new Client().post('/auth/register', {
          username: 'owner',
          password: 'b',
          reserveName: 'Okay',
        })
      ),
      'invalid_password'
    )
  })

  it('[04-40] a missing, unknown or mistyped field is 400, before any value rule', async () => {
    for (const body of [
      { username: 'owner', password: 'secret' },
      { ...valid(), extra: true },
      { ...valid(), password: 12345 },
      { username: 'a', password: 'b', reserveName: 5 },
    ]) {
      assert.equal(
        (await new Client().post('/auth/register', body)).status,
        400,
        JSON.stringify(body)
      )
    }
  })
  it('[04-40] /__reset removes users made after the seed', async () => {
    await reset()
    const made = new Client()
    const res = await made.post('/auth/register', {
      username: 'temp',
      password: 'secret',
      reserveName: 'Temp',
    })
    assert.equal(res.status, 201)
    await reset()
    const again = await new Client().post('/auth/login', { username: 'temp', password: 'secret' })
    assert.equal(again.status, 401)
  })
})
