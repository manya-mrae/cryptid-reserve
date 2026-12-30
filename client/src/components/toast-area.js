import { el } from '../util/el.js'

/**
 * A corner of the page where short messages appear (see util/notify.js). The live region is there from the start and
 * stays, so a screen reader announces each message that is added to it. The app shell has one.
 */
export class ToastArea extends HTMLElement {
  connectedCallback() {
    this.list = el('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' })
    this.replaceChildren(this.list)
  }

  add() {
    throw new Error('Not implemented yet [03-80]: show a message')
  }
}

customElements.define('toast-area', ToastArea)
