import bcrypt from 'bcrypt'
import { nextId } from './db.js'
import { createReserve } from './reserve.js'

const COLLECTIONS = ['users', 'reserves', 'habitats', 'creatures', 'trophies', 'counters']

// The demo seed: seven creatures in the three habitats, hunger spread between 0 and 90, and different
// ages (days) and strengths (hours of care; strength = care hours).
const DEMO_CREATURES = [
  ['Brann', 'lindorm', 1, 90, 12, 8],
  ['Dimma', 'skogsra', 1, 10, 30, 55],
  ['Alva', 'nacken', 2, 45, 5, 20],
  ['Frost', 'backahast', 2, 0, 0, 0],
  ['Mossa', 'skogsra', 3, 70, 21, 35],
  ['Tor', 'backahast', 3, 25, 9, 72],
  ['Ask', 'lindorm', 3, 55, 2, 3],
]

/** Remove everything and insert the seed state: user owner/owner, reserve Valley of Mists. */
export async function seed(db, { kind = 'empty', now = new Date() } = {}) {
  for (const name of COLLECTIONS) {
    await db.collection(name).deleteMany({})
  }
  const userId = await nextId(db, 'users')
  await db.collection('users').insertOne({
    id: userId,
    username: 'owner',
    passwordHash: await bcrypt.hash('owner', 4),
  })
  await createReserve(db, {
    userId,
    name: 'Valley of Mists',
    location: { lat: 56.9, lon: 14.8 },
  })
  if (kind === 'demo') {
    for (const [name, speciesId, habitatId, hunger, ageDays, careHours] of DEMO_CREATURES) {
      await db.collection('creatures').insertOne({
        id: await nextId(db, 'creatures'),
        reserveId: userId,
        name,
        speciesId,
        habitatId,
        hunger60: hunger * 60,
        careMinutes: careHours * 60,
        createdAt: new Date(now.getTime() - ageDays * 24 * 3_600_000),
        updatedAt: now,
      })
    }
  }
}
