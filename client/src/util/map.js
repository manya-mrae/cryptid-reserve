// Map geometry: the bounds the server accepts, the projection between lon/lat and the SVG,
// and the checks on a chosen position. Positions are always rounded to 0.1°, like the server does.
export const BOUNDS = { latMin: 55.3, latMax: 69.1, lonMin: 10.9, lonMax: 24.2 }

const LON0 = 8
const LAT0 = 70
const SCALE = 24 // SVG units per degree of latitude
const LON_FACTOR = 0.5 // a degree of longitude is about half as long as one of latitude here
export const WIDTH = (27 - LON0) * LON_FACTOR * SCALE
export const HEIGHT = (LAT0 - 54) * SCALE

export const toXY = ({ lat, lon }) => ({
  x: (lon - LON0) * LON_FACTOR * SCALE,
  y: (LAT0 - lat) * SCALE,
})

export const toLatLon = ({ x, y }) => ({
  lat: LAT0 - y / SCALE,
  lon: LON0 + x / (LON_FACTOR * SCALE),
})

export const round1 = (value) => Math.round(value * 10) / 10

export const inBounds = ({ lat, lon }) =>
  lat >= BOUNDS.latMin && lat <= BOUNDS.latMax && lon >= BOUNDS.lonMin && lon <= BOUNDS.lonMax

export const formatLocation = ({ lat, lon }) => `${lat.toFixed(1)} N, ${lon.toFixed(1)} E`

/** Round a chosen position and check it. Returns { location } or { error }. */
export function checkLocation({ lat, lon }) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { error: 'Enter numbers for latitude and longitude.' }
  }
  const location = { lat: round1(lat), lon: round1(lon) }
  if (!inBounds(location)) {
    return { error: `${formatLocation(location)} is outside Sweden's bounds (dashed box).` }
  }
  return { location }
}

const distance = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * LON_FACTOR)

export const nearestTown = (towns, point) =>
  towns.reduce((best, town) => (distance(town, point) < distance(best, point) ? town : best))
