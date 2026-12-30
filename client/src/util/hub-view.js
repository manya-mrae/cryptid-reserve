// Pure rules for the hub page: the map's viewport (zoom and pan), the list that stands in for the map,
// and a few small helpers. No DOM and no server, so they are easy to test.
import { fitReason, residentsOf } from './fit.js'
import { HEIGHT, WIDTH, toXY } from './map.js'

export const FULL = { x: 0, y: 0, w: WIDTH, h: HEIGHT }
// As close as the map goes: a fraction of Sweden's width, so that reserves a tenth of a degree apart are apart.
export const MAX_LEVEL = 32
const MIN_W = WIDTH / MAX_LEVEL
const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

/** Keep a viewport inside the map. */
export function fit(view) {
  const w = clamp(view.w, MIN_W, WIDTH)
  const h = (w / WIDTH) * HEIGHT
  return { x: clamp(view.x, 0, WIDTH - w), y: clamp(view.y, 0, HEIGHT - h), w, h }
}

/** Zoom by `factor` (2 = twice as close) around a point given as fractions (0..1) of the viewport. */
export function zoom(view, factor, at = { fx: 0.5, fy: 0.5 }) {
  const w = clamp(view.w / factor, MIN_W, WIDTH)
  const h = (w / WIDTH) * HEIGHT
  return fit({ x: view.x + (view.w - w) * at.fx, y: view.y + (view.h - h) * at.fy, w, h })
}

/** Move the viewport by fractions of its own size (0.25 = a quarter to the right). */
export const pan = (view, dx, dy) =>
  fit({ ...view, x: view.x + dx * view.w, y: view.y + dy * view.h })

export const viewBox = (view) => [view.x, view.y, view.w, view.h].map((n) => n.toFixed(1)).join(' ')

/** How close the viewport is: 1 for the whole map, `MAX_LEVEL` at most. */
export const level = (view) => WIDTH / view.w

/** Centre the viewport on a map point at (at least) the given level; a user who is closer already keeps that. */
export function focusOn(view, point, to) {
  const w = WIDTH / Math.max(to, level(view))
  const h = (w / WIDTH) * HEIGHT
  return fit({ x: point.x - w / 2, y: point.y - h / 2, w, h })
}

const lerp = (from, to, t) => from + (to - from) * Math.min(Math.max(t, 0), 1)

/**
 * What a wild creature looks like at this zoom. Common ones are dots from afar and grow into their picture when you
 * come closer; rare ones are hidden until you are close, then a glowing dot, then the picture. `scale` is relative to
 * full size.
 */
export function creatureLook(view, rare) {
  const zoomLevel = level(view)
  if (!rare) {
    return zoomLevel < 2.5
      ? { mode: 'dot', scale: 1 }
      : { mode: 'art', scale: lerp(0.6, 1, (zoomLevel - 2.5) / 3) }
  }
  if (zoomLevel < 2.5) {
    return { mode: 'hidden', scale: 0 }
  }
  return zoomLevel < 4
    ? { mode: 'dot', scale: 1 }
    : { mode: 'art', scale: lerp(0.7, 1, (zoomLevel - 4) / 3) }
}

/** How much a reserve shows at this zoom: only its marker, also its name and weather, or also its creatures. */
export function reserveDetail(view) {
  const zoomLevel = level(view)
  return zoomLevel < 1.6 ? 'far' : zoomLevel < 3 ? 'mid' : 'near'
}

/** Markers are drawn the same size on screen at any zoom: this is the scale from screen size to map units. */
export const unit = (view) => view.w / WIDTH

/** Screen pixels per unit of a marker's drawing: a reserve's badge (radius 6.5) is about 20 px across. */
export const MARKER_PX = 1.5

/**
 * The scale of a marker on a map drawn `width` pixels wide: the same size on screen at any zoom and on any map width,
 * so a wide map does not get large markers. Without a width (not drawn yet, or in a test) it falls back to `unit`.
 */
export const markerScale = (view, width, px = MARKER_PX) =>
  width > 0 ? (px * view.w) / width : unit(view)

export const position = (location) => toXY(location)

/** SMHI's scale for the mean wind, strongest first: from 14 m/s the hub map warns. */
export const WIND_WARNINGS = [
  { min: 33, level: 'hurricane', label: 'hurricane' },
  { min: 25, level: 'storm', label: 'storm' },
  { min: 14, level: 'hard', label: 'hard wind' },
]

/** The warning for a reserve's weather, or null for calm weather or none shared. */
export const windWarning = (weather) =>
  WIND_WARNINGS.find((w) => (weather?.windMs ?? 0) >= w.min) ?? null

/** A reserve's weather in words, with the warning if any ("rain, 8 °C, wind 27 m/s (storm)"), or null. */
export function weatherText(weather) {
  if (!weather) {
    return null
  }
  const warning = windWarning(weather)
  return `${weather.condition}, ${weather.temperatureC} °C, wind ${weather.windMs} m/s${warning ? ` (${warning.label})` : ''}`
}

/** One line above the map about the worst wind on it ("Storm near Siljan Woods, hard wind at 2 more"), or ''. */
export function weatherSummary(atlas) {
  const windy = atlas
    .filter((r) => windWarning(r.weather))
    .sort((a, b) => b.weather.windMs - a.weather.windMs)
  if (windy.length === 0) {
    return ''
  }
  const [worst, ...rest] = windy
  const label = windWarning(worst.weather).label
  const more = rest.length === 0 ? '' : `, hard wind or worse at ${rest.length} more`
  return `${label[0].toUpperCase()}${label.slice(1)} near ${worst.name}${more}`
}

/**
 * The rare species of the hub's wilderness, which are not in our server's catalog. The trophy shelf needs their names
 * also when none of them is out. A new rare species in the hub goes here too (and its picture in creature-art.js).
 */
export const RARE_NAMES = {
  norrskensvarg: 'Aurora Wolf',
  stjarnuggla: 'Star Owl',
  regnbagsgadda: 'Prism Pike',
  frostalg: 'Frost Elk',
  dimrav: 'Mist Fox',
  manmal: 'Moon Moth',
}

/** Species names known on this page: the rare ones, the catalog's, and what the hub says about wild creatures. */
export function speciesNames(catalog, wild) {
  const names = { ...RARE_NAMES, ...Object.fromEntries(catalog.map((s) => [s.id, s.name])) }
  for (const creature of wild) {
    names[creature.speciesId] = creature.speciesName
  }
  return names
}

export const nameOf = (names, id) => names[id] ?? id

/** The habitats a wild creature can be put in: the type suits the species, there is room and no bad neighbour. */
export function catchOptions(creature, habitats, creatures, speciesById) {
  const species = speciesById[creature.speciesId]
  if (!species) {
    return []
  }
  return habitats.filter(
    (habitat) => fitReason(species, habitat, residentsOf(creatures, habitat.id), speciesById).fits
  )
}

/**
 * One row per place or creature on the map, in the order a screen reader should meet them. A rare creature (not
 * `catchable`) is listed only when its species is in `known` (the trophies), so that the list does not give away what
 * is to be found on the map; a last row says how many are hidden.
 */
export function listRows(atlas, wild, names, ownId, known = []) {
  const reserves = atlas.map((reserve) => ({
    kind: 'reserve',
    key: `r-${reserve.reserveId}`,
    text: [
      `${reserve.name}${reserve.reserveId === ownId ? ' (yours)' : ''}`,
      reserve.status,
      `${reserve.creatures.length} creatures`,
      weatherText(reserve.weather),
    ]
      .filter(Boolean)
      .join(', '),
  }))
  const shown = wild.filter((c) => c.catchable || known.includes(c.speciesId))
  const hidden = wild.length - shown.length
  const wilds = shown.map((creature) => ({
    kind: creature.catchable ? 'wild' : 'rare',
    key: `w-${creature.id}`,
    id: creature.id,
    text: `${creature.name}, ${nameOf(names, creature.speciesId)}, strength ${creature.strength}, near ${creature.near}`,
  }))
  const rest =
    hidden === 0
      ? []
      : [
          {
            kind: 'hidden',
            key: 'hidden',
            text: `${hidden} rare ${hidden === 1 ? 'creature' : 'creatures'} not listed: find them on the map`,
          },
        ]
  return [...reserves, ...wilds, ...rest]
}

/**
 * What an event is about: its group (for the colour in the log) and the marker it points to on the map, if any.
 * A caught creature has left the wilderness, so that event points to the reserve that caught it.
 */
export function eventTarget(event) {
  const [group, what] = event.type.split('.')
  if (group === 'wild' && what !== 'caught' && event.wildId !== undefined) {
    return { group, kind: 'wild', id: event.wildId }
  }
  if (event.reserveId !== undefined) {
    return { group: what === 'caught' ? 'caught' : group, kind: 'reserve', id: event.reserveId }
  }
  return { group, kind: null, id: null }
}

/** Merge new events into the log: newest first, no duplicates, at most `max`. */
export function mergeEvents(log, incoming, max = 30) {
  const seen = new Set(log.map((event) => event.id))
  const fresh = incoming.filter((event) => !seen.has(event.id))
  return [...fresh, ...log].sort((a, b) => b.id - a.id).slice(0, max)
}
