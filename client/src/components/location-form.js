import { TOWNS } from '../data/towns.js'
import { BOUNDS, nearestTown } from '../util/map.js'
import { el } from '../util/el.js'

const byName = [...TOWNS].sort((a, b) => a.name.localeCompare(b.name, 'sv'))

/**
 * The controls next to the map: latitude, longitude, a town to start from, and Save.
 * Call `.show({ pick, changed, busy, error, status })` to update it.
 * It sends `choose` with { lat, lon } (not checked yet) and `save` with no detail.
 */
export class LocationForm extends HTMLElement {
  connectedCallback() {
    const send = (name, detail) => this.dispatchEvent(new CustomEvent(name, { detail }))
    const fromInputs = () =>
      send('choose', { lat: this.lat.valueAsNumber, lon: this.lon.valueAsNumber })

    this.lat = el('input', { type: 'number', step: '0.1', onchange: fromInputs })
    this.lon = el('input', { type: 'number', step: '0.1', onchange: fromInputs })
    this.town = el(
      'select',
      {
        onchange: () =>
          send(
            'choose',
            TOWNS.find((town) => town.name === this.town.value)
          ),
      },
      el('option', { value: '' }, 'Choose a town…'),
      byName.map((town) => el('option', { value: town.name }, town.name))
    )
    this.save = el('button', { type: 'button', onclick: () => send('save') }, 'Save location')
    this.nearest = el('p', { class: 'muted' })
    this.error = el('p', { class: 'error', role: 'alert' })
    this.status = el('p', { class: 'muted', role: 'status' })

    this.replaceChildren(
      el(
        'div',
        { class: 'row' },
        el('label', {}, 'Latitude', this.lat),
        el('label', {}, 'Longitude', this.lon)
      ),
      this.nearest,
      el(
        'p',
        { class: 'muted' },
        `Allowed: ${BOUNDS.latMin} to ${BOUNDS.latMax} N, ${BOUNDS.lonMin} to ${BOUNDS.lonMax} E (dashed box).`
      ),
      this.error,
      el('div', { class: 'row' }, this.save, this.status),
      el('label', {}, 'Quick pick', this.town)
    )
    this.render()
  }

  show(state) {
    this.state = state
    this.render()
  }

  render() {
    if (!this.lat || !this.state) {
      return
    }
    const { pick, changed, busy = false, error = '', status = '' } = this.state
    this.lat.value = pick.lat.toFixed(1)
    this.lon.value = pick.lon.toFixed(1)
    // The list follows the position: a town while the position is that town, otherwise the prompt.
    this.town.value =
      TOWNS.find((town) => town.lat === pick.lat && town.lon === pick.lon)?.name ?? ''
    this.nearest.textContent = `Rounded to 0.1°. Nearest weather station: ${nearestTown(TOWNS, pick).name}.`
    this.save.disabled = !changed || busy
    this.save.textContent = busy ? 'Saving…' : 'Save location'
    this.error.textContent = error
    this.status.textContent = status
  }
}

customElements.define('location-form', LocationForm)
