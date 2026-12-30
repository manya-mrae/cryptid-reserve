import './creature-art.js'
import { el, svgEl } from '../util/el.js'

const STEP = { 1: 60, 2: 46, 3: 36 } // the height of a step by place, in the SVG's units
const ORDER = [1, 0, 2] // the second to the left of the first, the third to the right
const MEDAL = { 1: 'gold', 2: 'silver', 3: 'bronze' }

/** A medal on a ribbon, coloured by the place, with the number on it. */
function medal(place) {
  return svgEl(
    'svg',
    {
      viewBox: '0 0 40 52',
      class: `podium-medal ${MEDAL[place] ?? 'bronze'}`,
      'aria-hidden': 'true',
    },
    svgEl('path', { class: 'ribbon', d: 'M10 0 H18 L24 20 H16Z M22 0 H30 L24 20 H16Z' }),
    svgEl('circle', { class: 'disc', cx: 20, cy: 32, r: 16 }),
    svgEl('circle', { class: 'rim', cx: 20, cy: 32, r: 12 }),
    svgEl('text', { x: 20, y: 37.5, 'text-anchor': 'middle' }, String(place))
  )
}

/** The step itself: a block with a lit top, its height by the place. */
function step(place) {
  const height = STEP[place] ?? STEP[3]
  return svgEl(
    'svg',
    {
      viewBox: `0 0 100 ${height}`,
      class: `podium-step ${MEDAL[place] ?? 'bronze'}`,
      'aria-hidden': 'true',
    },
    svgEl('rect', { class: 'block', width: 100, height, rx: 3 }),
    svgEl('rect', { class: 'top', width: 100, height: 6, rx: 3 }),
    svgEl('text', { x: 50, y: height / 2 + 12, 'text-anchor': 'middle' }, String(place))
  )
}

/**
 * The best three on a podium: `entries` is a list, best first, of { place, name, detail, href, own, species }.
 * With `species` the creature stands on its step; otherwise a medal does. Ties keep their shared place. Fewer than
 * three entries give fewer steps, and none gives nothing.
 */
export class LeaderPodium extends HTMLElement {
  #entries = []

  set entries(list) {
    this.#entries = list.slice(0, 3)
    this.render()
  }

  connectedCallback() {
    this.render()
  }

  render() {
    this.setAttribute('role', 'list')
    this.setAttribute('aria-label', this.getAttribute('label') ?? 'The best three')
    const shown = ORDER.filter((i) => i < this.#entries.length).map((i) => this.#entries[i])
    this.replaceChildren(
      ...shown.map((entry) =>
        el(
          'div',
          {
            role: 'listitem',
            class: `podium-place place-${entry.place}${entry.own ? ' own' : ''}`,
          },
          entry.species
            ? el('div', { class: 'podium-figure' }, el('creature-art', { species: entry.species }))
            : medal(entry.place),
          el('a', { class: 'podium-name', href: entry.href }, entry.name),
          el('span', { class: 'podium-detail muted' }, entry.detail),
          step(entry.place)
        )
      )
    )
  }
}

customElements.define('leader-podium', LeaderPodium)
