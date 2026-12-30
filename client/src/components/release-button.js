import { el } from '../util/el.js'

/**
 * A button that asks "are you sure?" before it sends `release`. Set `.creatureName` for the question.
 * Cancel and Escape go back to the button and keep the focus there.
 */
export class ReleaseButton extends HTMLElement {
  #name

  set creatureName(value) {
    this.#name = value
  }

  connectedCallback() {
    this.showButton()
  }

  showButton() {
    const button = el(
      'button',
      { class: 'secondary', onclick: () => this.showQuestion() },
      'Release for good'
    )
    this.replaceChildren(button)
    return button
  }

  showQuestion() {
    const yes = el(
      'button',
      { onclick: () => this.dispatchEvent(new CustomEvent('release')) },
      'Yes, release'
    )
    const cancel = () => this.showButton().focus()
    this.replaceChildren(
      el(
        'p',
        {
          role: 'alertdialog',
          class: 'card',
          'aria-label': `Release ${this.#name}`,
          onkeydown: (event) => event.key === 'Escape' && cancel(),
        },
        `Release ${this.#name} for good? This cannot be undone. `,
        yes,
        ' ',
        el('button', { class: 'secondary', onclick: cancel }, 'Cancel')
      )
    )
    yes.focus()
  }
}

customElements.define('release-button', ReleaseButton)
