import './creature-art.js'
import { el } from '../util/el.js'
import { capitalize, growthText } from '../util/format.js'

/**
 * The picture, mood and hunger of one creature, and a Feed button. Set `.creature`, `.species` and
 * `.habitat`; sends `feed`. Set `.busy` to true while the request runs (the button then ignores clicks). Setting `.creature` again
 * only updates what changed, so the picture keeps animating and the button keeps its focus.
 */
export class CreatureStatus extends HTMLElement {
  #busy
  #creature
  #habitat
  #species

  set creature(value) {
    this.#creature = value
    this.render()
  }

  set species(value) {
    this.#species = value
    this.render()
  }

  set habitat(value) {
    this.#habitat = value
    this.render()
  }

  set busy(value) {
    // aria-disabled, not disabled: a disabled button loses the keyboard focus.
    this.#busy = value
    this.feedButton?.setAttribute('aria-disabled', String(value))
  }

  connectedCallback() {
    this.render()
  }

  render() {
    const c = this.#creature
    if (!c || !this.isConnected) {
      return
    }
    if (!this.art) {
      this.build()
    }
    this.art.setAttribute('species', c.speciesId)
    this.art.setAttribute('mood', c.mood)
    this.where.textContent = `${this.#species?.name ?? c.speciesId} in ${this.#habitat?.name ?? 'unknown habitat'}`
    this.mood.textContent = `${capitalize(c.mood)}, hunger ${c.hunger}`
    this.meter.value = c.hunger
    this.meter.setAttribute('aria-label', `Hunger ${c.hunger} of 100`)
    this.growth.textContent = growthText(c)
  }

  build() {
    this.art = el('creature-art')
    this.where = el('p')
    this.mood = el('span')
    this.growth = el('p', { class: 'muted' })
    this.meter = el('meter', { min: 0, max: 100 })
    this.feedButton = el(
      'button',
      { onclick: () => !this.#busy && this.dispatchEvent(new CustomEvent('feed')) },
      'Feed'
    )
    this.replaceChildren(
      el(
        'div',
        { class: 'row' },
        this.art,
        el(
          'div',
          {},
          this.where,
          el('p', {}, this.mood, el('br'), this.meter),
          this.growth,
          this.feedButton
        )
      )
    )
  }
}

customElements.define('creature-status', CreatureStatus)
