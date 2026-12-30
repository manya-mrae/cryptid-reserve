import { MongoClient } from 'mongodb'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Connect with a short timeout and a few retries, because the database may still be starting. */
export async function connectDb(uri, log, { attempts = 10, delayMs = 1000 } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 2000 })
    try {
      await client.connect()
      await client.db().command({ ping: 1 })
      const db = client.db()
      await db.collection('users').createIndex({ username: 1 }, { unique: true })
      return { client, db }
    } catch (error) {
      await client.close().catch(() => {})
      log.warn({ attempt, attempts, err: error.message }, 'Cannot reach the database')
      if (attempt === attempts) {
        throw error
      }
      await sleep(delayMs)
    }
  }
}

/**
 * Replace the database `to` with a copy of `from`, collection by collection. TEST_MODE works on such a copy, so the
 * test hooks never touch your own data.
 */
export async function copyDb(from, to) {
  await to.dropDatabase()
  const collections = await from.listCollections({ type: 'collection' }).toArray()
  for (const { name } of collections.filter(({ name }) => !name.startsWith('system.'))) {
    await from
      .collection(name)
      .aggregate([{ $out: { db: to.databaseName, coll: name } }])
      .toArray()
  }
  await to.collection('users').createIndex({ username: 1 }, { unique: true })
}

/** Integer ids from a counters collection: 1, 2, 3, ... per name. */
export async function nextId(db, name) {
  const doc = await db
    .collection('counters')
    .findOneAndUpdate(
      { _id: name },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    )
  return doc.seq
}

export async function isDbUp(db) {
  try {
    await db.command({ ping: 1 })
    return true
  } catch {
    return false
  }
}
