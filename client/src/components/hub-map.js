import '../components/creature-art.js'
import { LAKES, LAND, NEIGHBOURS, ring } from '../data/sweden-map.js'
import { HEIGHT, WIDTH, toXY } from '../util/map.js'
import {
  FULL,
  creatureLook,
  focusOn,
  level,
  markerScale,
  pan,
  reserveDetail,
  viewBox,
  windWarning,
  zoom,
} from '../util/hub-view.js'
import { weatherIcon } from '../util/weather-icon.js'
import { el, svgEl } from '../util/el.js'

const points = (text) =>
  ring(text)
    .map(([lon, lat]) => toXY({ lat, lon }))
    .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ')
const shapes = (list, cls) =>
  list.map((text) => svgEl('polygon', { class: cls, points: points(text) }))
const RARE = (creature) => !creature.catchable
const CLOSE = 3.2 // how close the map goes when a reserve is chosen
const FLASH_MS = 4000
const RESIDENTS = 6 // at most this many creatures are drawn around a reserve
const ART = 1.4 // a wild creature's picture is drawn larger than the rest of a marker, so it can be seen

/** A small whole number from an id, so each creature wanders in its own rhythm. */
const rhythm = (id) => [...String(id)].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7)

/** A creature picture in the map, inside a foreignObject since creature-art is HTML. */
function art(speciesId, mood, size, dy = 0) {
  const holder = svgEl('foreignObject', {
    x: -size / 2,
    y: -size * 0.8 + dy,
    width: size,
    height: size * 0.8,
    'aria-hidden': 'true',
  })
  holder.append(el('creature-art', { species: speciesId, mood }))
  return holder
}

/**
 * A map of Sweden with the hub's reserves and wild creatures. Set `.reserves`, `.wild`, `.ownId`, `.selected`
 * ({ kind: 'reserve' | 'wild', id }). Sends `select` with the same shape when a marker is chosen.
 * `focusOwn()` moves the map to the own reserve, `focusWild(id)` to a wild creature, `flash(kind, id)` makes a marker
 * light up for a moment.
 * Zoom and pan: the buttons, the keys + - and arrows (when the map has focus), the mouse wheel and dragging.
 * The markers are kept between drawings, so a wild creature glides to where the hub says it is now and a marker
 * keeps the keyboard focus when new data arrives.
 * Finished code: the student connects it to data, the map itself is not an exercise.
 */
export class HubMap extends HTMLElement {
  #ownId
  #selected

  #view = FULL
  #reserves = []
  #wild = []
  #nodes = new Map()
  #flashing = new Set()

  connectedCallback() {
    this.reserveLayer = svgEl('g', { class: 'reserves' })
    this.wildLayer = svgEl('g', { class: 'wilderness' })
    // Reserves are drawn last, so their names stay readable among the creatures.
    this.markers = svgEl('g', { class: 'markers' }, this.wildLayer, this.reserveLayer)
    this.svg = svgEl(
      'svg',
      {
        class: 'hub-svg',
        viewBox: viewBox(this.#view),
        role: 'group',
        'aria-label':
          'Map of Sweden with reserves and wild creatures. Wild creatures are dots from afar and pictures when you zoom in; rare ones show only when you are close. The list below has the same information.',
        tabindex: '0',
      },
      svgEl('rect', { class: 'sea', x: 0, y: 0, width: WIDTH, height: HEIGHT }),
      svgEl(
        'g',
        { class: 'neighbours', 'aria-hidden': 'true' },
        ...shapes(NEIGHBOURS, 'neighbour')
      ),
      svgEl('g', { class: 'country', 'aria-hidden': 'true' }, ...shapes(LAND, 'land')),
      svgEl('g', { class: 'lakes', 'aria-hidden': 'true' }, ...shapes(LAKES, 'lake')),
      this.markers
    )
    this.svg.addEventListener('keydown', (event) => this.key(event))
    this.svg.addEventListener('wheel', (event) => this.wheel(event), { passive: false })
    this.svg.addEventListener('pointerdown', (event) => this.dragStart(event))
    this.svg.addEventListener('pointermove', (event) => this.dragMove(event))
    this.svg.addEventListener('pointerup', () => (this.drag = null))
    this.svg.addEventListener('pointercancel', () => (this.drag = null))
    // The markers keep their size in pixels, so they are drawn again when the map gets wider or narrower.
    if (globalThis.ResizeObserver) {
      new ResizeObserver(() => this.draw()).observe(this.svg)
    }
    const button = (label, text, onclick) =>
      el('button', { class: 'secondary', type: 'button', 'aria-label': label, onclick }, text)
    this.replaceChildren(
      this.svg,
      el(
        'div',
        { class: 'map-controls', role: 'group', 'aria-label': 'Map controls' },
        button('Zoom in', '+', () => this.setView(zoom(this.#view, 1.5))),
        button('Zoom out', '−', () => this.setView(zoom(this.#view, 1 / 1.5))),
        button('Move left', '←', () => this.setView(pan(this.#view, -0.25, 0))),
        button('Move right', '→', () => this.setView(pan(this.#view, 0.25, 0))),
        button('Move up', '↑', () => this.setView(pan(this.#view, 0, -0.25))),
        button('Move down', '↓', () => this.setView(pan(this.#view, 0, 0.25))),
        button('Go to my reserve', 'Mine', () => this.focusOwn()),
        button('Show all of Sweden', 'Reset', () => this.setView(FULL))
      )
    )
    this.draw()
  }

  set reserves(value) {
    this.#reserves = value
    this.draw()
  }

  set wild(value) {
    this.#wild = value
    this.draw()
  }

  set ownId(value) {
    this.#ownId = value
    this.draw()
  }

  /** Moves the map close to a wild creature, as when the page opens on one from a link. */
  focusWild(id) {
    const creature = this.#wild.find((c) => c.id === id)
    if (creature && this.svg) {
      this.setView(focusOn(this.#view, toXY(creature.position), CLOSE))
    }
  }

  set selected(value) {
    const before = this.#selected
    this.#selected = value
    const changed = value && (before?.kind !== value.kind || before.id !== value.id)
    const reserve =
      changed && value.kind === 'reserve' && this.#reserves.find((r) => r.reserveId === value.id)
    // A common creature is zoomed in on too, as a reserve is. A rare one is not: finding it is the game.
    const creature =
      changed && value.kind === 'wild' && this.#wild.find((c) => c.id === value.id && !RARE(c))
    const place = reserve ? reserve.location : creature?.position
    if (place && this.svg) {
      this.setView(focusOn(this.#view, toXY(place), CLOSE))
    } else {
      this.draw()
    }
  }

  get view() {
    return this.#view
  }

  setView(view) {
    this.#view = view
    this.svg.setAttribute('viewBox', viewBox(view))
    this.draw()
  }

  /** Centre the map on the own reserve. Returns false while the reserve is not known yet. */
  focusOwn(to = CLOSE) {
    const own = this.#reserves.find((r) => r.reserveId === this.#ownId)
    if (!own || !this.svg) {
      return false
    }
    this.setView(focusOn(FULL, toXY(own.location), to))
    return true
  }

  /** Light up a marker for a few seconds, for news about it. */
  flash(kind, id) {
    const key = `${kind}-${id}`
    this.#flashing.add(key)
    this.draw()
    setTimeout(() => {
      this.#flashing.delete(key)
      this.draw()
    }, FLASH_MS).unref?.()
  }

  key(event) {
    const moves = {
      ArrowLeft: [-0.2, 0],
      ArrowRight: [0.2, 0],
      ArrowUp: [0, -0.2],
      ArrowDown: [0, 0.2],
    }
    if (event.key === '+' || event.key === '=') {
      this.setView(zoom(this.#view, 1.5))
    } else if (event.key === '-') {
      this.setView(zoom(this.#view, 1 / 1.5))
    } else if (moves[event.key] && event.target === this.svg) {
      this.setView(pan(this.#view, ...moves[event.key]))
    } else {
      return
    }
    event.preventDefault()
  }

  wheel(event) {
    event.preventDefault()
    const box = this.svg.getBoundingClientRect()
    const at = {
      fx: (event.clientX - box.left) / box.width,
      fy: (event.clientY - box.top) / box.height,
    }
    this.setView(zoom(this.#view, event.deltaY < 0 ? 1.25 : 1 / 1.25, at))
  }

  dragStart(event) {
    if (event.target.closest?.('.marker')) {
      return
    }
    this.drag = { x: event.clientX, y: event.clientY }
  }

  dragMove(event) {
    if (!this.drag) {
      return
    }
    const box = this.svg.getBoundingClientRect()
    const dx = (event.clientX - this.drag.x) / box.width
    const dy = (event.clientY - this.drag.y) / box.height
    this.drag = { x: event.clientX, y: event.clientY }
    this.setView(pan(this.#view, -dx, -dy))
  }

  choose(kind, id) {
    this.dispatchEvent(new CustomEvent('select', { detail: { kind, id } }))
  }

  /** A new marker: the outer group is moved (and glides, see hub.css), the inner one is scaled and drawn. */
  marker(kind, id) {
    const inner = svgEl('g', { class: 'body' })
    const node = svgEl('g', { tabindex: '0', role: 'button' }, inner)
    node.inner = inner
    node.addEventListener('click', () => this.choose(kind, id))
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        event.stopPropagation()
        this.choose(kind, id)
      }
    })
    return node
  }

  /** Put one marker on the map: reuse the one with this key, and draw its content again only when it changed. */
  place(layer, { key, kind, id, location, scale, cls, label, look, content }) {
    let node = this.#nodes.get(key)
    const fresh = !node
    if (fresh) {
      node = this.marker(kind, id)
      this.#nodes.set(key, node)
    }
    const chosen = this.#selected?.kind === kind && this.#selected?.id === id
    const { x, y } = toXY(location)
    node.setAttribute(
      'class',
      `marker ${cls}${chosen ? ' chosen' : ''}${this.#flashing.has(key) ? ' flash' : ''}`
    )
    node.setAttribute('aria-label', label)
    node.setAttribute('aria-pressed', String(chosen))
    node.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`
    node.inner.setAttribute('transform', `scale(${scale.toFixed(3)})`)
    const lookKey = `${look}|${chosen}`
    if (node.look !== lookKey) {
      node.look = lookKey
      node.inner.replaceChildren(svgEl('title', {}, label), ...content(chosen))
    }
    if (fresh) {
      layer.append(node)
    }
  }

  reserveMarker(reserve, k, detail) {
    const own = reserve.reserveId === this.#ownId
    const residents = detail === 'near' ? reserve.creatures.slice(0, RESIDENTS) : []
    const showName = own || detail !== 'far'
    const condition = detail === 'far' ? null : reserve.weather?.condition
    // The degrees when closer; a wind warning at any zoom, since a storm is news.
    const degrees = condition ? reserve.weather.temperatureC : null
    const warning = windWarning(reserve.weather)
    return {
      key: `reserve-${reserve.reserveId}`,
      kind: 'reserve',
      id: reserve.reserveId,
      location: reserve.location,
      scale: k,
      cls: `reserve ${reserve.status}${own ? ' own' : ''}`,
      label: `${reserve.name}, ${reserve.status}${warning ? `, ${warning.label}` : ''}`,
      look: JSON.stringify([
        reserve.name,
        reserve.status,
        own,
        detail,
        condition,
        degrees,
        warning?.level,
        residents.map((c) => [c.speciesId, c.mood]),
      ]),
      content: (chosen) =>
        [
          residents.length > 0 ? svgEl('ellipse', { class: 'yard', rx: 40, ry: 28, cy: -4 }) : null,
          // The creatures stand in a half circle behind the reserve, so the marker stays on top.
          ...residents.map((c, i) => {
            const angle = Math.PI * (0.15 + (0.7 * (i + 0.5)) / residents.length)
            const holder = svgEl('g', {
              class: 'resident',
              transform: `translate(${(-Math.cos(angle) * 30).toFixed(1)} ${(-Math.sin(angle) * 22 + 6).toFixed(1)})`,
            })
            holder.append(art(c.speciesId, c.mood, 26))
            return holder
          }),
          own ? svgEl('circle', { class: 'pulse', r: 8 }) : null,
          chosen ? svgEl('circle', { class: 'ring', r: 16 }) : null,
          svgEl('circle', { class: 'badge', r: own ? 8 : 6.5 }),
          svgEl('path', {
            class: 'roof',
            d: own ? 'M-4 2.5 L0 -4.5 L4 2.5Z' : 'M-3 2 L0 -4 L3 2Z',
          }),
          condition
            ? svgEl(
                'g',
                { class: 'weather', transform: 'translate(-15 -9) scale(0.85)' },
                weatherIcon(condition)
              )
            : null,
          degrees === null
            ? null
            : svgEl('text', { class: 'degrees', x: -15, y: 7 }, `${Math.round(degrees)}°`),
          warning
            ? svgEl(
                'g',
                { class: `wind-warning ${warning.level}`, transform: 'translate(5 -17)' },
                svgEl('path', { class: 'pole', d: 'M0 0 V12' }),
                svgEl('path', { class: 'flag', d: 'M0 0.5 L10 3 L0 5.5Z' })
              )
            : null,
          showName
            ? svgEl(
                'text',
                { class: 'name', x: 12, y: own ? 0 : 4 },
                reserve.name,
                own ? svgEl('tspan', { class: 'here', x: 12, dy: 12 }, 'You are here') : ''
              )
            : null,
        ].filter(Boolean),
    }
  }

  wildMarker(creature, k) {
    const rare = RARE(creature)
    const look = creatureLook(this.#view, rare)
    const dot = look.mode === 'dot'
    const speed = 5 + (rhythm(creature.id) % 6)
    return {
      key: `wild-${creature.id}`,
      kind: 'wild',
      id: creature.id,
      location: creature.position,
      scale: k * (dot ? 1 : look.scale * ART),
      cls: `wild${rare ? ' rare' : ''}${dot ? ' dot' : ''}`,
      label: `${creature.name}, ${creature.speciesName}${rare ? ', rare' : ''}`,
      look: look.mode,
      content: () =>
        dot
          ? [svgEl('circle', { class: 'halo', r: rare ? 5 : 3.5 })]
          : [
              svgEl(
                'g',
                {
                  class: 'wander',
                  style: `animation-duration: ${speed}s; animation-delay: -${rhythm(creature.id) % speed}s`,
                },
                svgEl('ellipse', { class: 'halo', cy: -1, rx: rare ? 17 : 12, ry: rare ? 9 : 4 }),
                art(creature.speciesId, 'content', 30)
              ),
            ],
    }
  }

  /** Markers keep their size on screen at any zoom and map width, so their scale is set again when either changes. */
  draw() {
    if (!this.markers) {
      return
    }
    const k = markerScale(this.#view, this.svg.clientWidth)
    const detail = reserveDetail(this.#view)
    const seen = new Set()
    const put = (layer, spec) => {
      seen.add(spec.key)
      this.place(layer, spec)
    }
    for (const reserve of this.#reserves) {
      put(this.reserveLayer, this.reserveMarker(reserve, k, detail))
    }
    // A rare creature that is still hidden is not drawn at all, so it is not in the focus order either.
    for (const creature of this.#wild) {
      if (creatureLook(this.#view, RARE(creature)).mode !== 'hidden') {
        put(this.wildLayer, this.wildMarker(creature, k))
      }
    }
    for (const [key, node] of this.#nodes) {
      if (!seen.has(key)) {
        node.remove()
        this.#nodes.delete(key)
      }
    }
    this.dataset.level = level(this.#view).toFixed(1)
  }
}

customElements.define('hub-map', HubMap)
