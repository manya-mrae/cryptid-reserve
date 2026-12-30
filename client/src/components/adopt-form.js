import './creature-art.js'
import { el } from '../util/el.js'
import { residentsOf, speciesMap, suitableHabitats } from '../util/fit.js'
import { habitatCard } from './habitat-card.js'
import { speciesInfo } from './species-info.js'
import { validateAdoption } from '../validate.js'

/**
 * Adopt a creature: choose species, name and a habitat that suits it.
 * Set `.options = { species, habitats, creatures }` (all from the server). Sends `adopt` with
 * { name, speciesId, habitatId } once the values look valid; the parent sends the request and
 * shows a server error with `.error`.
 */
export class AdoptForm extends HTMLElement {
  #species
  #habitats
  #creatures
  #byId
  #form
  #speciesPanel
  #habitatPanel
  #message
  #button

  set options({ species, habitats, creatures }) {
    this.#species = species
    this.#habitats = habitats
    this.#creatures = creatures
    this.#byId = speciesMap(species)
    this.#build()
  }

  set error(message) {
    this.#message.textContent = message
  }

  get #chosenSpecies() {
    return this.#byId[this.#form.elements.speciesId.value]
  }

  #build() {
    this.#speciesPanel = el('div')
    this.#habitatPanel = el('div')
    this.#message = el('p', { class: 'error', role: 'alert', id: 'adopt-error' })
    this.#button = el('button', { type: 'submit' }, 'Adopt')
    this.#form = el(
      'form',
      { class: 'stack', novalidate: true, onsubmit: (event) => this.#submit(event) },
      el(
        'label',
        {},
        'Species',
        el(
          'select',
          { name: 'speciesId', onchange: () => this.#update() },
          el('option', { value: '' }, 'Choose…'),
          this.#species.map((s) => el('option', { value: s.id }, s.name))
        )
      ),
      this.#speciesPanel,
      el('label', {}, 'Name', el('input', { name: 'name', autocomplete: 'off' })),
      el(
        'label',
        {},
        'Habitat',
        el('select', { name: 'habitatId', onchange: () => this.#showHabitat() })
      ),
      this.#habitatPanel,
      this.#message,
      this.#button
    )
    this.replaceChildren(this.#form)
    this.#update()
  }

  /** The species changed: list the habitats that suit it (keeping the chosen one if it still does). */
  #update() {
    const species = this.#chosenSpecies
    const select = this.#form.elements.habitatId
    const previous = select.value
    const suitable = species ? suitableHabitats(species, this.#habitats) : this.#habitats
    select.replaceChildren(
      el('option', { value: '' }, 'Choose…'),
      ...suitable.map((h) => el('option', { value: h.id }, `${h.name} (${h.type})`))
    )
    select.value = previous
    this.#speciesPanel.replaceChildren(species ? this.#pictureWith(species) : '')
    this.#showHabitat()
  }

  /** Show the card for the chosen habitat, including whether the chosen species fits. */
  #showHabitat() {
    const habitat = this.#habitats.find((h) => String(h.id) === this.#form.elements.habitatId.value)
    const residents = habitat ? residentsOf(this.#creatures, habitat.id) : []
    this.#habitatPanel.replaceChildren(
      habitat ? habitatCard(habitat, residents, this.#chosenSpecies, this.#byId) : ''
    )
  }

  /** The species picture next to its information. */
  #pictureWith(species) {
    return el(
      'div',
      { class: 'with-art' },
      el('creature-art', { species: species.id }),
      speciesInfo(species, this.#byId)
    )
  }

  #submit(event) {
    event.preventDefault()

    const f = this.#form.elements

    const values = {
      name: f.name.value.trim(),
      speciesId: f.speciesId.value,
      habitatId: Number(f.habitatId.value) || null,
    }

    const errors = validateAdoption(values)

    this.#showErrors(errors)

    if (Object.keys(errors).length === 0) {
      this.dispatchEvent(
        new CustomEvent('adopt', {
          detail: values,
          bubbles: true,
        })
      )
    }
  }
  /** Show the first error and mark every field that is wrong. */
  #showErrors(errors) {
    this.#message.textContent = Object.values(errors)[0] ?? ''
    for (const name of ['name', 'speciesId', 'habitatId']) {
      const field = this.#form.elements[name]
      if (errors[name]) {
        field.setAttribute('aria-invalid', 'true') // an empty value would mean false
      } else {
        field.removeAttribute('aria-invalid')
      }
      field.setAttribute('aria-describedby', 'adopt-error')
    }
  }
}

customElements.define('adopt-form', AdoptForm)
