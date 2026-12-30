import bcrypt from 'bcrypt'

// Until 04-30 the only user is owner/owner, kept in memory.
const OWNER = {
  id: 1,
  username: 'owner',
  passwordHash: bcrypt.hashSync('owner', 10),
  reserveName: 'Valley of Mists',
}

export async function findUser(db, username) {
  return username === OWNER.username ? OWNER : null
}

export async function findUserById(db, id) {
  return id === OWNER.id ? OWNER : null
}

export async function createUser() {
  throw new Error('Not implemented yet [04-30]: createUser should insert the user in MongoDB')
}
