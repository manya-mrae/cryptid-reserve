import '../components/creature-art.js'
import '../components/hub-map.js'
import '../components/todo-box.js'
import '../components/wild-panel.js'
import { hasFeature } from '../features.js'
import { formatTime } from '../util/format.js'
import { bestColumns, ownRow, placeText } from '../util/leaderboard.js'
import { rankBoard } from '../util/rank-board.js'
import { messageFor } from '../util/errors.js'
import {
  catchOptions,
  eventTarget,
  listRows,
  mergeEvents,
  nameOf,
  speciesNames,
  weatherSummary,
} from '../util/hub-view.js'
import { speciesMap } from '../util/fit.js'
import { poll } from '../util/poll.js'
import { el } from '../util/el.js'
import * as creatureService from '../services/creatures.js'
import * as habitatService from '../services/habitats.js'
import * as hubService from '../services/hub.js'
import * as speciesService from '../services/species.js'

const ATLAS_MS = 30000
const FAST_MS = 10000

/**
 * The hub page: the map with other reserves and the wild creatures, the hub's news as it happens, a panel to catch,
 * spot or let out creatures, and a list with the same information as the map. It opens on the own reserve. Everything
 * from the hub arrives through our own server and may fail with 503; then the page keeps what it has and says so, the
 * rest of the app is untouched. `#/hub/<reserveId>` (a link from the leaderboard) opens on that reserve instead, with
 * its places from the leaderboard next to your own, and `#/hub/wild/<id>` on a wild creature. The page is wide: the map, the panel and the news side by side.
 */
export async function hubView({ reserveId: wanted = null, wildId = null } = {}) {
  const wantedWild = wildId === null ? null : Number(wildId)
  if (!hasFeature('hub')) {
    return el(
      'section',
      { class: 'stack' },
      el('h1', {}, 'The hub'),
      el('todo-box', { issue: '06-30', what: 'The hub view' })
    )
  }
  const wildernessOn = hasFeature('wilderness')
  const [species, habitats0, creatures0] = await Promise.all([
    speciesService.list(),
    habitatService.list(),
    creatureService.list(),
  ])
  const byId = speciesMap(species)
  const state = {
    atlas: [],
    trophies: [],
    ownId: null,
    wild: [],
    log: [],
    latestId: 0,
    fresh: new Set(),
    started: false,
    selected: null,
    habitats: habitats0,
    creatures: creatures0,
    board: null, // the leaderboard, for the two rank cards; null until it is loaded or while it is locked
  }

  const map = el('hub-map')
  const panel = el('wild-panel')
  const notice = el('p', { class: 'muted', role: 'status' })
  const local = el('p', { class: 'muted' })
  const gone = el('p', { class: 'muted' })
  const live = el('p', { class: 'hub-live' })
  const windLine = el('p', { class: 'hub-wind', hidden: true })
  const list = el('ul', { class: 'hub-list' })
  const logList = el('ol', { class: 'hub-log', 'aria-live': 'polite', 'aria-label': 'Hub events' })
  const trophies = el('section', { class: 'trophy-shelf', 'aria-label': 'Trophies' })
  let trophiesShown = null // what the shelf shows now, so that a poll does not redraw (and restart) the pictures
  panel.footer = trophies
  const letOutBox = el('div', { class: 'card stack' })
  const rankBox = el('div', { class: 'card stack hub-rank' })
  const chosenRankBox = el('div', { class: 'card stack hub-rank chosen-rank', hidden: true })
  const section = el(
    'section',
    { class: 'stack hub wide' },
    el(
      'div',
      { class: 'hub-head' },
      el('h1', {}, 'The hub'),
      live,
      windLine,
      el(
        'p',
        { class: 'muted' },
        'Every reserve that is connected, and the wilderness between them. The map is the same for everyone.'
      )
    ),
    notice,
    local,
    gone,
    el(
      'div',
      { class: 'hub-layout' },
      el('div', { class: 'stack hub-map-side' }, map),
      // On a wide screen the panel (with the chosen reserve's rank) is one column, and the own rank and the news
      // another, next to the map.
      el(
        'div',
        { class: 'hub-side' },
        el('div', { class: 'stack' }, panel, chosenRankBox),
        el(
          'div',
          { class: 'stack' },
          rankBox,
          el('div', { class: 'card stack hub-news' }, el('h2', {}, 'Live from the hub'), logList)
        )
      )
    ),
    wildernessOn ? letOutBox : null,
    el('details', { class: 'hub-all' }, el('summary', {}, 'Everything on the map as a list'), list)
  )

  const names = () => speciesNames(species, state.wild)
  const selectedWild = () =>
    state.selected?.kind === 'wild' && state.wild.find((c) => c.id === state.selected.id)
  const selectedReserve = () =>
    state.selected?.kind === 'reserve' && state.atlas.find((r) => r.reserveId === state.selected.id)

  function drawPanel() {
    const wild = selectedWild()
    const reserve = selectedReserve()
    if (wild) {
      panel.selection = {
        kind: 'wild',
        creature: wild,
        // Catching and spotting need the server's wilderness routes; without them the panel only shows the creature.
        options: wildernessOn ? catchOptions(wild, state.habitats, state.creatures, byId) : null,
      }
    } else if (reserve) {
      const own = reserve.reserveId === state.ownId
      // The hub's list of the own reserve is only as new as the server's last ping, so a creature let out or caught
      // would stay or be missing for a few minutes. The own server's list is up to date.
      const creatures = own ? state.creatures : reserve.creatures
      const labelled = {
        ...reserve,
        creatures: creatures.map((c) => ({
          ...c,
          speciesName: nameOf(names(), c.speciesId),
        })),
        trophies: reserve.trophies.map((id) => nameOf(names(), id)),
      }
      panel.selection = {
        kind: 'reserve',
        reserve: labelled,
        own,
      }
    } else {
      panel.selection = null
    }
  }

  function select(selected) {
    state.selected = selected
    map.selected = selected
    panel.message = null
    drawPanel()
    drawChosenRank()
  }

  function drawLists() {
    list.replaceChildren(
      ...listRows(
        state.atlas,
        state.wild,
        names(),
        state.ownId,
        state.trophies.map((t) => t.speciesId)
      ).map((row) =>
        el(
          'li',
          { class: row.kind },
          row.kind === 'reserve' || row.kind === 'hidden'
            ? row.text
            : el(
                'button',
                { class: 'link', onclick: () => select({ kind: 'wild', id: row.id }) },
                row.text
              )
        )
      )
    )
    logList.replaceChildren(
      ...state.log.map((event) => {
        const target = eventTarget(event)
        const text = target.kind
          ? el(
              'button',
              { class: 'link', onclick: () => select({ kind: target.kind, id: target.id }) },
              event.text
            )
          : event.text
        return el(
          'li',
          { class: `event ${target.group}${state.fresh.has(event.id) ? ' fresh' : ''}` },
          el('time', { datetime: event.at }, formatTime(event.at)),
          ' ',
          text
        )
      })
    )
    const active = state.atlas.filter((r) => r.status === 'active').length
    live.textContent =
      state.atlas.length === 0
        ? ''
        : `${active} ${active === 1 ? 'reserve' : 'reserves'} online · ${state.wild.length} creatures in the wilderness`
    windLine.textContent = weatherSummary(state.atlas)
    windLine.hidden = windLine.textContent === ''
    drawTrophies()
  }

  // The trophy shelf: one picture per rare species this reserve has spotted, with where and when.
  function drawTrophies() {
    const named = state.trophies.map((t) => ({ ...t, name: nameOf(names(), t.speciesId) }))
    const key = wildernessOn ? JSON.stringify(named) : ''
    if (key === trophiesShown) {
      return
    }
    trophiesShown = key
    trophies.hidden = !wildernessOn
    if (!wildernessOn) {
      trophies.replaceChildren()
      return
    }
    trophies.replaceChildren(
      el('h3', {}, 'Your trophies'),
      state.trophies.length === 0
        ? el('p', { class: 'muted' }, 'None yet: spot a rare creature on the map.')
        : el(
            'ul',
            { class: 'trophy-list' },
            ...named.map((t) =>
              el(
                'li',
                {},
                el('creature-art', { species: t.speciesId, mood: 'content' }),
                el('strong', {}, t.name),
                el('span', { class: 'muted' }, `near ${t.near}, ${formatTime(t.at)}`)
              )
            )
          )
    )
  }

  function drawLetOut(message = null) {
    const select = el(
      'select',
      { id: 'let-out' },
      state.creatures.map((c) =>
        el('option', { value: c.id }, `${c.name} (${nameOf(names(), c.speciesId)})`)
      )
    )
    letOutBox.replaceChildren(
      el('h2', {}, 'Let a creature out'),
      el(
        'p',
        { class: 'muted' },
        'It joins the wilderness and anyone may catch it. There is a limit on how many you can let out.'
      ),
      state.creatures.length === 0
        ? el('p', { class: 'muted' }, 'You have no creatures to let out.')
        : el(
            'div',
            { class: 'row end' },
            el('label', {}, 'Creature ', select),
            el(
              'button',
              { class: 'secondary', onclick: () => letOut(Number(select.value)) },
              'Let out'
            )
          ),
      el('p', { class: message?.error ? 'error' : 'muted', role: 'alert' }, message?.text ?? '')
    )
  }

  const show = () => {
    map.reserves = state.atlas
    map.wild = state.wild
    map.ownId = state.ownId
    drawLists()
    if (state.selected && !selectedWild() && !selectedReserve()) {
      select(null)
    } else {
      drawPanel()
    }
  }

  const hubDown = (error) => {
    notice.textContent =
      error.code === 'hub_unavailable' || error.status === 503
        ? 'The hub cannot be reached right now. You see what we got last time; your own reserve works as usual.'
        : messageFor(error)
    throw error
  }
  const hubUp = () => (notice.textContent = '')

  const loadAtlas = async () => {
    const data = await hubService.atlas().catch(hubDown)
    hubUp()
    state.atlas = data.reserves
    state.ownId = data.reserveId
    // A server shows one reserve in the hub, its first user's; the others are told why theirs is missing.
    local.textContent =
      state.ownId === null
        ? "Your reserve is not on this map: a server shows one reserve in the hub, its first user's. Yours works as usual."
        : ''
    show()
    // The first time, the map opens on the own reserve (or the one in the address) and the panel shows it.
    const first = wanted ?? state.ownId
    if (wantedWild === null && !state.started && state.atlas.some((r) => r.reserveId === first)) {
      state.started = true
      if (!state.selected) {
        select({ kind: 'reserve', id: first })
      }
    }
  }
  // "Your rank": a short summary of the leaderboard, locked like the page until the server has the route.
  const loadRank = async () => {
    let board
    try {
      board = await hubService.leaderboard()
    } catch (error) {
      if (error.status === 404) {
        rankBox.replaceChildren(el('todo-box', { issue: '06-40', what: 'Your rank' }))
        rankBox.classList.remove('card')
        return
      }
      throw error // the 503 is already said by the other parts of the page
    }
    rankBox.classList.add('card')
    state.board = board
    drawRank()
    drawChosenRank()
  }
  function drawRank() {
    const board = state.board
    const own = ownRow(board)
    const total = board.reserves.length
    const best = own ? bestColumns(own, board.reserves) : []
    rankBox.replaceChildren(
      el('h2', {}, 'Your rank'),
      own
        ? el(
            'p',
            {},
            el('strong', { class: 'hub-rank-place' }, placeText(own.ranks.verified, total)),
            ' verified, ',
            el('strong', { class: 'hub-rank-place' }, placeText(own.ranks.reported, total)),
            ' reported.',
            best.length === 0
              ? ''
              : ` Best at ${best
                  .map((c) => `${c.label.toLowerCase()} (${placeText(own.ranks[c.key], total)})`)
                  .join(', ')}.`
          )
        : el(
            'p',
            { class: 'muted' },
            "Your reserve is not on the leaderboard: only the server's first user's is."
          ),
      own ? rankBoard(own, { total, own: true, named: false }) : '',
      el('a', { href: '#/leaderboard' }, 'See the whole leaderboard')
    )
  }
  // The places of the reserve chosen on the map, when it is not your own: the same board as on the leaderboard.
  function drawChosenRank() {
    const row =
      state.selected?.kind === 'reserve' &&
      state.selected.id !== state.ownId &&
      state.board?.reserves.find((r) => r.reserveId === state.selected.id)
    chosenRankBox.hidden = !row
    chosenRankBox.replaceChildren(
      ...(row
        ? [
            el('h2', {}, `${row.name}'s rank`),
            rankBoard(row, { total: state.board.reserves.length, named: false }),
          ]
        : [])
    )
  }
  const loadTrophies = async () => {
    state.trophies = (await hubService.trophies()).trophies
    drawLists()
  }
  const loadWild = async () => {
    state.wild = (await hubService.wilderness().catch(hubDown)).creatures
    hubUp()
    show()
    // Opened on a wild creature (from the leaderboard): choose it and move the map to it, once.
    if (wantedWild !== null && !state.started) {
      state.started = true
      if (state.wild.some((c) => c.id === wantedWild)) {
        select({ kind: 'wild', id: wantedWild })
        map.focusWild(wantedWild)
      } else {
        gone.textContent =
          'That creature is not in the wilderness any more: someone caught it, or it moved on.'
      }
    }
  }
  const loadEvents = async () => {
    const data = await hubService.events(state.latestId).catch(hubDown)
    // Events that arrive after the first load are news: they light up in the log and on the map.
    const news = state.latestId === 0 ? [] : data.events
    state.fresh = new Set(news.map((event) => event.id))
    for (const event of news) {
      const target = eventTarget(event)
      if (target.kind) {
        map.flash(target.kind, target.id)
      }
    }
    state.latestId = Math.max(state.latestId, data.latestId)
    state.log = mergeEvents(state.log, data.events)
    hubUp()
    drawLists()
  }
  async function reloadMine() {
    ;[state.creatures, state.habitats] = await Promise.all([
      creatureService.list(),
      habitatService.list(),
    ])
    if (wildernessOn) {
      drawLetOut()
    }
  }

  async function act(run, done) {
    panel.busy = true
    try {
      panel.message = { text: await run() }
    } catch (error) {
      panel.message = { text: messageFor(error), error: true }
    } finally {
      panel.busy = false
    }
    await Promise.allSettled([loadWild(), loadEvents(), loadAtlas(), loadTrophies(), reloadMine()])
    done?.()
    drawPanel()
  }

  async function letOut(id) {
    try {
      await hubService.letOut(id)
      await Promise.allSettled([loadWild(), loadEvents()])
      await reloadMine()
      drawPanel()
      drawLetOut({ text: 'It is out in the wilderness.' })
    } catch (error) {
      drawLetOut({ text: messageFor(error), error: true })
    }
  }

  map.addEventListener('select', ({ detail }) => select(detail))
  panel.addEventListener('catch', ({ detail }) =>
    act(async () => {
      const creature = await hubService.catchWild(detail.id, detail.habitatId, detail.name)
      // The creature has left the wilderness: show the own reserve, where it is now.
      state.selected = state.ownId === null ? null : { kind: 'reserve', id: state.ownId }
      map.selected = state.selected
      return `${creature.name} is now in your reserve.`
    })
  )
  panel.addEventListener('spot', ({ detail }) =>
    act(async () => {
      const trophy = await hubService.spot(detail.id)
      return trophy.new
        ? 'A new trophy for your collection.'
        : 'You had already spotted this species.'
    })
  )

  if (wildernessOn) {
    drawLetOut()
  }
  // Polling stops by itself when the view has left the page; it starts once the view is on it.
  let mounted = false
  const alive = () => {
    mounted ||= section.isConnected
    return !mounted || section.isConnected
  }
  poll(loadAtlas, ATLAS_MS, { alive })
  poll(loadRank, ATLAS_MS, { alive })
  if (wildernessOn) {
    poll(loadTrophies, ATLAS_MS, { alive })
  }
  poll(loadWild, FAST_MS, { alive })
  poll(loadEvents, FAST_MS, { alive })
  return section
}
