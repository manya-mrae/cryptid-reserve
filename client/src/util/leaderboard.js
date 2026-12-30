// The leaderboard's columns and the small pure functions the page and the "Your rank" card share. The hub
// counts everything and gives each reserve its place per column (`ranks`); the client only sorts and formats.

/**
 * The columns of the reserves table. `verified`: the hub has seen it itself; otherwise the reserve's own server
 * reports it in its ping. `hint` is shown on hover and in the details.
 */
export const COLUMNS = [
  {
    key: 'connectedSince',
    label: 'Connected since',
    verified: true,
    hint: 'The first ping. The earliest is best.',
  },
  {
    key: 'uptime',
    label: 'Uptime',
    verified: true,
    hint: 'The share of the last 7 days with a ping every hour.',
  },
  { key: 'catches', label: 'Catches', verified: true, hint: 'Creatures caught in the wilderness.' },
  {
    key: 'releases',
    label: 'Let out',
    verified: true,
    hint: 'Creatures let out into the wilderness.',
  },
  { key: 'trophies', label: 'Trophies', verified: true, hint: 'Rare species spotted.' },
  { key: 'creatures', label: 'Creatures', verified: false, hint: 'Creatures in the reserve now.' },
  {
    key: 'strength',
    label: 'Strength',
    verified: false,
    hint: 'The strength of all its creatures together.',
  },
  { key: 'species', label: 'Species', verified: false, hint: 'Different species in the reserve.' },
  {
    key: 'care',
    label: 'Care',
    verified: false,
    hint: 'The share of its creatures that were content, last 7 days.',
  },
  { key: 'oldestDays', label: 'Oldest', verified: false, hint: 'The age of its oldest creature.' },
]

const percent = (share) => `${Math.round(share * 100)} %`

/** A number from `stats` as the table shows it. */
export function formatStat(key, value) {
  if (value === null || value === undefined) {
    return '–'
  }
  if (key === 'connectedSince') {
    return new Date(value).toLocaleDateString('en-GB', { dateStyle: 'medium' })
  }
  if (key === 'uptime' || key === 'care') {
    return percent(value)
  }
  if (key === 'oldestDays') {
    return value === 1 ? '1 day' : `${value} days`
  }
  return String(value)
}

/**
 * The two places the hub gives besides the columns. There is no place over all ten: a reserve's own word (reported)
 * must not lift it on what the hub has seen (verified).
 */
export const PLACES = [
  { key: 'verified', label: 'Verified', hint: 'By the mean place in the five verified columns.' },
  {
    key: 'reported',
    label: 'Reported',
    hint: 'By the mean place in the five reported columns, care counted twice.',
  },
]

/** The label of a column or of one of the two places. */
export const labelOf = (key) => [...PLACES, ...COLUMNS].find((c) => c.key === key)?.label ?? key

/**
 * The rows sorted by one column or place: by the place the hub gave (`ranks[key]`), best first, or worst first
 * with `descending`. Equal places keep the hub's order (verified, then reported). A new array; the rows are not
 * changed.
 */
export function sortRows(rows, key = 'verified', descending = false) {
  const sign = descending ? -1 : 1
  return [...rows].sort(
    (a, b) =>
      sign * (a.ranks[key] - b.ranks[key]) ||
      a.ranks.verified - b.ranks.verified ||
      a.ranks.reported - b.ranks.reported
  )
}

/** "3rd of 80" */
export function placeText(rank, total) {
  const tens = rank % 100
  const suffix =
    tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[rank % 10] ?? 'th')
  return `${rank}${suffix} of ${total}`
}

/** The own row, or null for a user whose reserve the server does not ping (reserveId null). */
export const ownRow = (board) =>
  board.reserveId === null
    ? null
    : (board.reserves.find((r) => r.reserveId === board.reserveId) ?? null)

/**
 * The columns where the reserve does best, at most `count`, for the short summary on the hub page. A place it shares
 * with another reserve is left out: when nobody has caught anything, all are "1st" in catches, which says nothing.
 */
export function bestColumns(row, rows, count = 3) {
  const shared = (key) => rows.some((r) => r !== row && r.ranks?.[key] === row.ranks[key])
  return COLUMNS.filter((c) => !shared(c.key))
    .sort((a, b) => row.ranks[a.key] - row.ranks[b.key])
    .slice(0, count)
}

/** The link that opens the hub page with a reserve chosen on the map. */
export const hubLink = (reserveId) => `#/hub/${encodeURIComponent(reserveId)}`

/** The columns of the "In the wild" table: a key of a wild creature (as `GET /wilderness` gives it) and its label. */
export const WILD_COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'speciesName', label: 'Species' },
  { key: 'strength', label: 'Strength' },
  { key: 'ageDays', label: 'Age' },
  { key: 'near', label: 'Near' },
  { key: 'origin', label: 'Let out by' },
]

/**
 * The wild creatures anyone can catch, sorted by a column: largest or last first with `descending`. The rare ones
 * (not `catchable`) are left out, so that they are found on the map. A new array.
 */
export function wildRows(wild, key = 'strength', descending = true) {
  const sign = descending ? -1 : 1
  const value = (c) => (key === 'origin' ? (c.origin ?? 'the wilderness') : c[key])
  return wild
    .filter((c) => c.catchable)
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)]
      return (
        sign * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) || a.id - b.id
      )
    })
}

/** The link that opens the hub page with a wild creature chosen on the map. */
export const wildLink = (id) => `#/hub/wild/${encodeURIComponent(id)}`

/** A table longer than this is shortened: the top ten and the rows around the own one, with "Show all". */
export const SHORT_FROM = 20

/**
 * The rows a long table shows: the first `top`, and `around` rows on each side of the own row. A left-out stretch
 * becomes `{ gap: n }` with the number of rows in it. A table of at most `SHORT_FROM` rows is shown whole.
 */
export function shortRows(rows, ownId, top = 10, around = 2) {
  if (rows.length <= SHORT_FROM) {
    return rows
  }
  const own = rows.findIndex((r) => r.reserveId === ownId)
  const shown = []
  let gap = 0
  rows.forEach((row, i) => {
    if (i < top || (own >= 0 && Math.abs(i - own) <= around)) {
      if (gap > 0) {
        shown.push({ gap })
        gap = 0
      }
      shown.push(row)
    } else {
      gap += 1
    }
  })
  return gap > 0 ? [...shown, { gap }] : shown
}
