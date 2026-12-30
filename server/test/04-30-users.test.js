import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import pino from 'pino'
import { connectDb } from '../src/db.js'
import { seed } from '../src/seed.js'
import { createUser, findUser, findUserById } from '../src/users.js'
import { testDbUri } from './mongo-uri.js'

// users.js against a database of its own (the tests empty it), on the MongoDB from .env (npm run db).
const uri = process.env.UNIT_MONGODB_URI ?? testDbUri('cryptid_unit_tests')
let client, db

describe('[04-30] users in MongoDB', () => {
  before(async () => {
    ;({ client, db } = await connectDb(uri, pino({ level: 'silent' }), { attempts: 1 }))
  })
  after(() => client?.close())
  beforeEach(() => seed(db))

  it('[04-30] findUser finds owner in the database, with the reserve name', async () => {
    // A name that only the database knows: a copy of owner kept in memory would still say Valley of Mists.
    await db.collection('reserves').updateOne({ userId: 1 }, { $set: { name: 'Hidden Glen' } })
    const user = await findUser(db, 'owner')
    assert.equal(user?.id, 1)
    assert.equal(user.username, 'owner')
    assert.equal(user.reserveName, 'Hidden Glen')
    assert.match(user.passwordHash, /^\$2[aby]\$/)
    assert.equal((await findUserById(db, 1))?.reserveName, 'Hidden Glen')
  })

  it('[04-30] findUser and findUserById give null for a user that does not exist', async () => {
    assert.equal(await findUser(db, 'nobody'), null)
    assert.equal(await findUserById(db, 99), null)
  })

  it('[04-30] createUser stores a new user with a bcrypt hash, never the password', async () => {
    const created = await createUser(db, { username: 'alice', password: 'secret123' })
    assert.deepEqual(created, { id: 2, username: 'alice' })
    const stored = await db.collection('users').findOne({ username: 'alice' })
    assert.equal(stored.password, undefined)
    assert.notEqual(stored.passwordHash, 'secret123')
    assert.match(stored.passwordHash, /^\$2[aby]\$/)
  })

  it('[04-30] a taken username throws the duplicate key error 11000', async () => {
    await assert.rejects(createUser(db, { username: 'owner', password: 'secret123' }), {
      code: 11000,
    })
    assert.equal(await db.collection('users').countDocuments(), 1)
  })

  // Last on purpose: alice is left in the database, for the look with mongosh in step 4 of the issue.
  it('[04-30] findUser and findUserById find the new user', async () => {
    await createUser(db, { username: 'alice', password: 'secret123' })
    assert.equal((await findUser(db, 'alice'))?.id, 2)
    assert.equal((await findUserById(db, 2))?.username, 'alice')
  })
})
