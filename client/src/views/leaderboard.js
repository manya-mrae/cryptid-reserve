import '../components/leader-podium.js'
import '../components/todo-box.js'
import { hasFeature } from '../features.js'
import { formatTime } from '../util/format.js'
import { messageFor } from '../util/errors.js'
import {
  COLUMNS,
  PLACES,
  WILD_COLUMNS,
  formatStat,
  hubLink,
  labelOf,
  ownRow,
  placeText,
  shortRows,
  SHORT_FROM,
  sortRows,
  wildLink,
  wildRows,
} from '../util/leaderboard.js'
import { poll } from '../util/poll.js'
import { rankBoard } from '../util/rank-board.js'
import { el } from '../util/el.js'
import * as hubService from '../services/hub.js'
import * as speciesService from '../services/species.js'

const REFRESH_MS = 30000 // the server keeps one answer for 30 seconds, asking more often gives nothing new

/**
 * The hub's leaderboard: every reserve with its place in each column and its two places, verified and reported,
 * and the strongest and oldest creatures. The hub counts and ranks; this page shows the reserves in two tables,
 * verified and reported, five columns each (side by side when there is room, one at a time with a switch when not).
 * Each puts the best three on a podium, sorts by the column you click, and opens or closes a reserve's details when you
 * click its row (as many as you like), with a link to it on the hub map. A third tab lists the wild creatures anyone
 * can catch (from GET /api/wilderness, the rare ones left out), each with a link to it on the map. Locked until the
 * server has GET /api/leaderboard (it answers 404).
 */
export async function leaderboardView() {
  const locked = (issue, what) =>
    el('section', { class: 'stack' }, el('h1', {}, 'Leaderboard'), el('todo-box', { issue, what }))
  if (!hasFeature('hub')) {
    return locked('06-30', 'The hub')
  }
  let board
  try {
    board = await hubService.leaderboard()
  } catch (error) {
    if (error.status === 404) {
      return locked('06-40', 'The leaderboard')
    }
    throw error
  }
  const names = Object.fromEntries((await speciesService.list()).map((s) => [s.id, s.name]))
  const state = {
    board,
    tab: 'reserves',
    shown: 'verified', // the table shown when there is room for only one
    sort: {
      verified: { key: 'verified', descending: false },
      reported: { key: 'reported', descending: false },
      wild: { key: 'strength', descending: true },
    },
    wild: null, // the creatures in the wilderness, asked for when the tab is opened; null until then
    // The rows with their details open, per table: the user opens and closes each one. Your own starts open.
    open: { verified: new Set([board.reserveId]), reported: new Set() },
    all: { verified: false, reported: false }, // a long table shows all its rows, or the top and the rows around yours
  }

  const notice = el('p', { class: 'muted', role: 'status' })
  const summary = el('p', { class: 'muted' })
  const tabs = el('div', { class: 'row', role: 'tablist', 'aria-label': 'Leaderboard' })
  const body = el('div', { class: 'stack' })
  const section = el(
    'section',
    { class: 'stack leaderboard wide' },
    el('h1', {}, 'Leaderboard'),
    el(
      'p',
      { class: 'muted' },
      'Every reserve in the hub. Click a column to sort by it, and a row to see the details. ',
      el('span', { class: 'verified' }, 'Verified'),
      ' columns are what the hub has seen itself; ',
      el('span', { class: 'reported' }, 'reported'),
      " ones are what each reserve's server says in its ping."
    ),
    notice,
    summary,
    tabs,
    body
  )

  function drawTabs() {
    const tab = (id, text) =>
      el(
        'button',
        {
          role: 'tab',
          class: state.tab === id ? '' : 'secondary',
          'aria-selected': String(state.tab === id),
          onclick: async () => {
            state.tab = id
            draw()
            if (id === 'wild' && state.wild === null) {
              await loadWild()
              draw()
            }
          },
        },
        text
      )
    tabs.replaceChildren(
      tab('reserves', 'Reserves'),
      tab('creatures', 'Creatures'),
      tab('wild', 'In the wild')
    )
  }

  function sortBy(group, key) {
    const sort = state.sort[group]
    sort.descending = sort.key === key ? !sort.descending : false
    sort.key = key
    draw()
  }

  function header(group, key, label, extra = {}) {
    const { key: sortKey, descending } = state.sort[group]
    const sorted = sortKey === key
    return el(
      'th',
      {
        scope: 'col',
        'aria-sort': sorted ? (descending ? 'descending' : 'ascending') : 'none',
        ...extra,
      },
      el(
        'button',
        { class: 'link', onclick: () => sortBy(group, key) },
        label,
        sorted ? (descending ? ' ▲' : ' ▼') : ''
      )
    )
  }

  // The details of a row in one of the tables: both places, and a tile for each of the table's own five columns.
  // Sticky, so that the board stays in view when the wide table is scrolled sideways.
  function details(row, columns) {
    const own = row.reserveId === state.board.reserveId
    return el(
      'tr',
      { class: 'details' },
      el(
        'td',
        { colspan: String(columns.length + 2) },
        rankBoard(row, { total: state.board.reserves.length, columns, own, link: true })
      )
    )
  }

  // One of the two tables: its place, the name and its five columns, also in the details below a row.
  function reservesTable(group) {
    const place = PLACES.find((p) => p.key === group)
    const columns = COLUMNS.filter((c) => c.verified === (group === 'verified'))
    const { key, descending } = state.sort[group]
    const rows = sortRows(state.board.reserves, key, descending)
    const long = rows.length > SHORT_FROM
    const width = String(columns.length + 2)
    const toggle = (text) =>
      el(
        'button',
        {
          class: 'link',
          onclick: () => {
            state.all[group] = !state.all[group]
            draw()
          },
        },
        text
      )
    const gapRow = (gap) =>
      el(
        'tr',
        { class: 'gap' },
        el('td', { colspan: width }, `… ${gap} more · `, toggle(`Show all ${rows.length}`))
      )
    return el(
      'div',
      { class: 'table-scroll' },
      el(
        'table',
        { class: 'leaderboard-table' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            header(group, group, '#', { class: `place ${group}`, title: place.hint }),
            el('th', { scope: 'col' }, 'Reserve'),
            ...columns.map((c) => header(group, c.key, c.label, { class: group, title: c.hint }))
          )
        ),
        el(
          'tbody',
          {},
          ...(state.all[group] ? rows : shortRows(rows, state.board.reserveId)).flatMap((row) => {
            if (row.gap) {
              return [gapRow(row.gap)]
            }
            const open = state.open[group].has(row.reserveId)
            const tr = el(
              'tr',
              { class: `${row.reserveId === state.board.reserveId ? 'own' : ''} ${row.status}` },
              el(
                'td',
                { class: 'place', title: `Mean place ${row.scores[group]}` },
                String(row.ranks[group])
              ),
              el(
                'th',
                { scope: 'row' },
                el(
                  'button',
                  {
                    class: 'link',
                    'aria-expanded': String(open),
                    onclick: () => {
                      state.open[group][open ? 'delete' : 'add'](row.reserveId)
                      draw()
                    },
                  },
                  row.name
                )
              ),
              ...columns.map((c) =>
                el(
                  'td',
                  { title: `Place ${row.ranks[c.key]}` },
                  formatStat(c.key, row.stats[c.key])
                )
              )
            )
            return open ? [tr, details(row, columns)] : [tr]
          }),
          long && state.all[group]
            ? el(
                'tr',
                { class: 'gap' },
                el('td', { colspan: width }, toggle('Show the top 10 and yours'))
              )
            : null
        )
      )
    )
  }

  // The best three by the column a table is sorted by, always best first: the podium does not turn around.
  function reservesPodium(group) {
    const { key } = state.sort[group]
    const place = PLACES.find((p) => p.key === key)
    const entries = sortRows(state.board.reserves, key).map((row) => ({
      place: row.ranks[key],
      name: row.name,
      detail: place ? `mean place ${row.scores[key]}` : formatStat(key, row.stats[key]),
      href: hubLink(row.reserveId),
      own: row.reserveId === state.board.reserveId,
    }))
    return el(
      'figure',
      { class: 'podium' },
      el('leader-podium', { '.entries': entries, label: `The best three by ${labelOf(key)}` }),
      el('figcaption', { class: 'muted' }, `The best three by ${labelOf(key).toLowerCase()}.`)
    )
  }

  // Scrolls the own row of the table in view into the middle of the screen, and lights it up for a moment.
  function jumpToMine() {
    const row = section.querySelector(`.leaderboard-panel.${state.shown} tr.own`)
    if (!row) {
      return
    }
    row.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    row.querySelector('button')?.focus({ preventScroll: true })
    row.classList.remove('jumped')
    void row.offsetWidth // restarts the animation
    row.classList.add('jumped')
  }

  // Both tables, each in a panel with its podium. Where only one fits, the switch picks it (see hub.css).
  function reserves() {
    const switcher = el(
      'div',
      { class: 'leaderboard-switch', role: 'group', 'aria-label': 'Table shown' },
      ...PLACES.map((p) =>
        el(
          'button',
          {
            class: p.key,
            'aria-pressed': String(state.shown === p.key),
            onclick: () => {
              state.shown = p.key
              draw()
            },
          },
          p.label
        )
      )
    )
    const panel = (p) =>
      el(
        'section',
        { class: `card stack leaderboard-panel ${p.key}`, 'aria-label': `${p.label} places` },
        el('h2', {}, el('span', { class: p.key }, p.label)),
        el('p', { class: 'muted' }, p.hint),
        reservesPodium(p.key),
        reservesTable(p.key)
      )
    const jump = ownRow(state.board)
      ? el('button', { class: 'secondary leaderboard-jump', onclick: jumpToMine }, 'Jump to mine')
      : null
    return el(
      'div',
      { class: 'leaderboard-reserves', 'data-shown': state.shown },
      el('div', { class: 'row leaderboard-tools' }, switcher, jump),
      el('div', { class: 'leaderboard-panels' }, ...PLACES.map(panel))
    )
  }

  function creaturePodium(list, key) {
    const entries = list.map((c, i) => ({
      place: i + 1,
      name: c.name,
      detail: key === 'strength' ? `strength ${c.strength}` : formatStat('oldestDays', c.ageDays),
      href: hubLink(c.reserveId),
      own: c.reserveId === state.board.reserveId,
      species: c.speciesId,
    }))
    return el('leader-podium', { '.entries': entries, label: 'The best three' })
  }

  function creatureTable(title, list, key) {
    return el(
      'div',
      { class: 'card stack' },
      el('h2', {}, title),
      list.length === 0 ? '' : creaturePodium(list, key),
      list.length === 0
        ? el('p', { class: 'muted' }, 'No creatures yet.')
        : el(
            'table',
            { class: 'leaderboard-table' },
            el(
              'thead',
              {},
              el(
                'tr',
                {},
                ...['#', 'Name', 'Species', 'Strength', 'Age', 'Reserve'].map((text) =>
                  el('th', { scope: 'col' }, text)
                )
              )
            ),
            el(
              'tbody',
              {},
              ...list.map((c, i) =>
                el(
                  'tr',
                  { class: c.reserveId === state.board.reserveId ? 'own' : '' },
                  el('td', {}, String(i + 1)),
                  el('th', { scope: 'row' }, c.name),
                  el('td', {}, names[c.speciesId] ?? c.speciesId),
                  el('td', {}, String(c.strength)),
                  el('td', {}, formatStat('oldestDays', c.ageDays)),
                  el('td', {}, el('a', { href: hubLink(c.reserveId) }, c.reserveName))
                )
              )
            )
          )
    )
  }

  // The wild creatures anyone can catch, sortable like the other tables. Catching is on the hub map, where the link goes.
  function wildTable() {
    if (state.wild === null) {
      return el('p', { class: 'muted', role: 'status' }, 'Loading the wilderness…')
    }
    const { key, descending } = state.sort.wild
    const rows = wildRows(state.wild, key, descending)
    return el(
      'div',
      { class: 'card stack' },
      el('h2', {}, 'In the wild'),
      el(
        'p',
        { class: 'muted' },
        'The creatures that nobody has caught yet. Click a name to see it on the hub map, where you can catch it. ' +
          'The rare ones are not here: find them on the map.'
      ),
      rows.length === 0
        ? el('p', { class: 'muted' }, 'No creatures to catch right now.')
        : el(
            'div',
            { class: 'table-scroll' },
            el(
              'table',
              { class: 'leaderboard-table wild-table' },
              el(
                'thead',
                {},
                el('tr', {}, ...WILD_COLUMNS.map((c) => header('wild', c.key, c.label)))
              ),
              el(
                'tbody',
                {},
                ...rows.map((c) =>
                  el(
                    'tr',
                    {},
                    el('th', { scope: 'row' }, el('a', { href: wildLink(c.id) }, c.name)),
                    el('td', {}, c.speciesName ?? names[c.speciesId] ?? c.speciesId),
                    el('td', {}, String(c.strength)),
                    el('td', {}, formatStat('oldestDays', c.ageDays)),
                    el('td', {}, c.near),
                    el('td', {}, c.origin ?? 'the wilderness')
                  )
                )
              )
            )
          )
    )
  }

  async function loadWild() {
    try {
      state.wild = (await hubService.wilderness()).creatures
    } catch (error) {
      state.wild = state.wild ?? []
      notice.textContent =
        error.status === 503 ? 'The hub cannot be reached right now.' : messageFor(error)
    }
  }

  function draw() {
    const own = ownRow(state.board)
    const total = state.board.reserves.length
    summary.textContent = own
      ? `Your reserve ${own.name} is ${placeText(own.ranks.verified, total)} verified and ${placeText(own.ranks.reported, total)} reported. Updated ${formatTime(state.board.computedAt)}.`
      : `Your reserve is not on the leaderboard: a server shows one reserve in the hub, its first user's. Updated ${formatTime(state.board.computedAt)}.`
    drawTabs()
    body.replaceChildren(
      ...(state.tab === 'reserves'
        ? [reserves()]
        : state.tab === 'wild'
          ? [wildTable()]
          : [
              el(
                'div',
                { class: 'leaderboard-creatures' },
                creatureTable('The strongest', state.board.creatures.strongest, 'strength'),
                creatureTable('The oldest', state.board.creatures.oldest, 'ageDays')
              ),
            ])
    )
  }

  async function refresh() {
    try {
      state.board = await hubService.leaderboard()
      notice.textContent = ''
      if (state.tab === 'wild') {
        await loadWild()
      }
      draw()
    } catch (error) {
      notice.textContent =
        error.status === 503
          ? 'The hub cannot be reached right now. You see the leaderboard as it was.'
          : messageFor(error)
      throw error
    }
  }

  draw()
  let mounted = false
  const alive = () => {
    mounted ||= section.isConnected
    return !mounted || section.isConnected
  }
  poll(refresh, REFRESH_MS, { alive, immediate: false })
  return section
}
