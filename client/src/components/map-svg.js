import { TOWNS } from '../data/towns.js'
import { OUTLINE } from '../data/sweden.js'
import { svgEl } from '../util/el.js'
import { BOUNDS, HEIGHT, WIDTH, toLatLon, toXY } from '../util/map.js'

const points = (list) => list.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

function grid() {
  const lines = []
  for (const lon of [10, 15, 20, 25]) {
    const x = toXY({ lat: 60, lon }).x
    lines.push(svgEl('line', { class: 'grid', x1: x, y1: 0, x2: x, y2: HEIGHT }))
  }
  for (const lat of [55, 60, 65, 70]) {
    const y = toXY({ lat, lon: 10 }).y
    lines.push(svgEl('line', { class: 'grid', x1: 0, y1: y, x2: WIDTH, y2: y }))
  }
  return lines
}

function allowedBox() {
  const topLeft = toXY({ lat: BOUNDS.latMax, lon: BOUNDS.lonMin })
  const bottomRight = toXY({ lat: BOUNDS.latMin, lon: BOUNDS.lonMax })
  return svgEl('rect', {
    class: 'box',
    x: topLeft.x,
    y: topLeft.y,
    width: bottomRight.x - topLeft.x,
    height: bottomRight.y - topLeft.y,
  })
}

const atXY = (location) => {
  const { x, y } = toXY(location)
  return { cx: x, cy: y }
}

const townDots = () =>
  TOWNS.map((town) => svgEl('circle', { class: 'town', ...atXY(town), r: 1.6 }))

/**
 * A map of Sweden. Set `.saved` (the reserve's location) and `.pick` (a position not saved yet, or null).
 * With the attribute `interactive`, a click on the map sends a `choose` event with { lat, lon }.
 */
export class MapSvg extends HTMLElement {
  #pick
  #saved

  connectedCallback() {
    this.savedMark = svgEl('circle', { class: 'saved', r: 4.5 })
    this.pickMark = svgEl('circle', { class: 'pick', r: 4.5, hidden: '' })
    this.svg = svgEl(
      'svg',
      { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img', 'aria-label': 'Map of Sweden' },
      svgEl('rect', { class: 'sea', width: WIDTH, height: HEIGHT }),
      ...grid(),
      svgEl('polygon', {
        class: 'land',
        points: points(OUTLINE.map(([lon, lat]) => toXY({ lat, lon }))),
      }),
      allowedBox(),
      ...townDots(),
      this.savedMark,
      this.pickMark
    )
    if (this.hasAttribute('interactive')) {
      this.svg.style.cursor = 'crosshair'
      this.svg.setAttribute('aria-label', 'Map of Sweden. Click to choose a position.')
      this.svg.addEventListener('click', (event) => this.choose(event))
    }
    this.replaceChildren(this.svg)
    this.draw()
  }

  set saved(location) {
    this.#saved = location
    this.draw()
  }

  set pick(location) {
    this.#pick = location
    this.draw()
  }

  choose(event) {
    const box = this.svg.getBoundingClientRect()
    const location = toLatLon({
      x: ((event.clientX - box.left) / box.width) * WIDTH,
      y: ((event.clientY - box.top) / box.height) * HEIGHT,
    })
    this.dispatchEvent(new CustomEvent('choose', { detail: location }))
  }

  draw() {
    if (!this.svg) {
      return
    }
    place(this.savedMark, this.#saved)
    place(this.pickMark, this.#pick)
  }
}

/** Put a marker on a location, or hide it when there is none. */
function place(mark, location) {
  mark.toggleAttribute('hidden', !location)
  if (location) {
    for (const [name, value] of Object.entries(atXY(location))) {
      mark.setAttribute(name, value)
    }
  }
}

customElements.define('map-svg', MapSvg)
