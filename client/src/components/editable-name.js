import { el } from '../util/el.js'

/**
 * A name you can click to edit. Set `.name`, and `.validate` (a function that returns an error text
 * or ''). Sends `rename` with { name } when the new name looks valid. The parent saves it, then sets
 * `.name` again (back to showing) or `.error` (stay editing and show the message).
 */
export class EditableName extends HTMLElement {
  #name
  #validate

  set name(value) {
    const wasEditing = this.contains(document.activeElement)
    this.#name = value
    this.show()
    if (wasEditing) {
      this.button.focus()
    }
  }

  set validate(fn) {
    this.#validate = fn
  }

  set error(message) {
    if (this.message) {
      this.message.textContent = message
    }
  }

  connectedCallback() {
    if (!this.hasChildNodes()) {
      this.show()
    }
  }

  /** Show the name as a button. */
  show() {
    this.message = null
    this.button = el(
      'button',
      {
        type: 'button',
        class: 'link',
        'aria-label': `Rename ${this.#name}`,
        onclick: () => this.edit(),
      },
      `${this.#name} ✎`
    )
    this.replaceChildren(this.button)
  }

  /** Back to the name, with the focus on its button. */
  cancel() {
    this.show()
    this.button.focus()
  }

  /** Show an input with Save and Cancel. Enter saves, Escape cancels. */
  edit() {
    this.input = el('input', {
      name: 'name',
      value: this.#name,
      'aria-label': 'Name',
      autocomplete: 'off',
      onkeydown: (event) => event.key === 'Escape' && this.cancel(),
    })
    this.message = el('span', { class: 'error', role: 'alert' })
    this.replaceChildren(
      el(
        'form',
        { class: 'row', onsubmit: (event) => this.submit(event) },
        this.input,
        el('button', {}, 'Save'),
        el(
          'button',
          { type: 'button', class: 'secondary', onclick: () => this.cancel() },
          'Cancel'
        ),
        this.message
      )
    )
    this.input.select()
  }

  submit(event) {
    event.preventDefault()
    const name = this.input.value.trim()
    this.error = this.#validate?.(name) ?? ''
    if (!this.message.textContent) {
      this.dispatchEvent(new CustomEvent('rename', { detail: { name } }))
    }
  }
}

customElements.define('editable-name', EditableName)
