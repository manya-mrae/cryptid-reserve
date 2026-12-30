import { nextId } from './db.js'

// One habitat of each type, named after the type. Ids follow creation order.
const HABITATS = [
  { name: 'Mossmyren', type: 'bog' },
  { name: 'Fjällsjön', type: 'lake' },
  { name: 'Granskogen', type: 'forest' },
]

// Sweden's bounding box, see PUT /reserve/location.
export const BOUNDS = { latMin: 55.3, latMax: 69.1, lonMin: 10.9, lonMax: 24.2 }

export const round1 = (value) => Math.round(value * 10) / 10

export const inBounds = ({ lat, lon }) =>
  lat >= BOUNDS.latMin && lat <= BOUNDS.latMax && lon >= BOUNDS.lonMin && lon <= BOUNDS.lonMax

/** A random valid location, so that reserves spread out over the atlas. */
export function randomLocation() {
  const between = (min, max) => round1(min + Math.random() * (max - min))
  return {
    lat: between(BOUNDS.latMin + 0.1, BOUNDS.latMax - 0.1),
    lon: between(BOUNDS.lonMin + 0.1, BOUNDS.lonMax - 0.1),
  }
}

/** Create the reserve of a user with its three habitats. */
export async function createReserve(db, { userId, name, location }) {
  await db.collection('reserves').insertOne({ userId, name, location })
  for (const habitat of HABITATS) {
    await db.collection('habitats').insertOne({
      id: await nextId(db, 'habitats'),
      reserveId: userId,
      ...habitat,
    })
  }
}
