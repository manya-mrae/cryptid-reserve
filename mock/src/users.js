import bcrypt from 'bcrypt'

import { nextId } from './db.js'

async function withReserveName(db, user) {
  if (!user) {
    return null
  }
  const reserve = await db.collection('reserves').findOne({ userId: user.id })
  return { ...user, reserveName: reserve?.name }
}

/** The user with this username (including passwordHash and reserveName), or null. */
export async function findUser(db, username) {
  return withReserveName(db, await db.collection('users').findOne({ username }))
}

export async function findUserById(db, id) {
  return withReserveName(db, await db.collection('users').findOne({ id }))
}

/** Insert a user; throws the driver's duplicate key error (code 11000) if the username is taken. */
export async function createUser(db, { username, password }) {
  const user = { id: await nextId(db, 'users'), username }
  await db.collection('users').insertOne({ ...user, passwordHash: await bcrypt.hash(password, 10) })
  return user
}
