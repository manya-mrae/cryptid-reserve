import { COLUMNS, PLACES, formatStat, hubLink, placeText } from './leaderboard.js'
import { el } from './el.js'

/**
 * A reserve's places as a board, shared by the leaderboard's details and the hub page: a head with its name, its two
 * places and whether it is online, and a tile per column with the number large and the place as a badge (the column's
 * hint on hover). `columns` picks the tiles; `link` adds "Show on the hub map"; `named: false` leaves out the name
 * where a heading already says it.
 */
export function rankBoard(
  row,
  { total, columns = COLUMNS, own = false, link = false, named = true } = {}
) {
  return el(
    'div',
    { class: 'leaderboard-board' },
    el(
      'p',
      { class: 'leaderboard-board-head' },
      named ? el('strong', {}, row.name) : '',
      named && own ? ' (yours)' : '',
      ...PLACES.map((p) =>
        el(
          'span',
          { class: `badge ${p.key}`, title: `${p.hint} Mean place ${row.scores[p.key]}.` },
          `${p.label} ${placeText(row.ranks[p.key], total)}`
        )
      ),
      el('span', { class: `status ${row.status}` }, row.status === 'active' ? 'online' : 'quiet'),
      link ? el('a', { href: hubLink(row.reserveId) }, 'Show on the hub map') : ''
    ),
    el(
      'ul',
      { class: 'leaderboard-tiles' },
      ...columns.map((c) =>
        el(
          'li',
          {
            class: `tile ${c.verified ? 'verified' : 'reported'}`,
            title: `${c.hint} ${c.verified ? 'Verified by the hub.' : 'Reported by the reserve.'}`,
          },
          el('span', { class: 'tile-label' }, c.label),
          el('span', { class: 'tile-value' }, formatStat(c.key, row.stats[c.key])),
          el('span', { class: 'badge' }, `#${row.ranks[c.key]}`)
        )
      )
    )
  )
}
