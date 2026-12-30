import { el } from '../util/el.js'

/**
 * Move a creature to another habitat. Set `.options` (from moveOptions in util/fit.js); sends `move`
 * with { habitatId }. Habitats that do not fit are disabled and say why; the current one is selected,
 * and the button stays off until you choose another.
 */
export class MoveForm extends HTMLElement {
  #options

  set options(value) {
    this.#options = value
    this.render()
  }

  connectedCallback() {
    this.render()
  }

  render() {
    if (!this.#options) {
      return
    }
    const select = el(
      'select',
      { name: 'habitatId', onchange: () => update() },
      this.#options.map((o) =>
        el(
          'option',
          { value: o.id, selected: o.current, disabled: !o.fits },
          o.current ? `${o.name} (now)` : o.fits ? o.name : `${o.name} – ${o.reason}`
        )
      )
    )
    const button = el('button', { class: 'secondary' }, 'Move')
    const update = () => {
      button.disabled = this.#options.find((o) => o.id === Number(select.value))?.current ?? true
    }
    update()
    const submit = (event) => {
      event.preventDefault()
      this.dispatchEvent(new CustomEvent('move', { detail: { habitatId: Number(select.value) } }))
    }
    this.replaceChildren(
      el('form', { class: 'row end', onsubmit: submit }, el('label', {}, 'Move to', select), button)
    )
  }
}

customElements.define('move-form', MoveForm)
