import * as testHooks from '../services/test-hooks.js'
import { hasTestHooks, infoLoaded } from '../features.js'
import { el } from '../util/el.js'

const STEPS = [
  ['+1 h', 60],
  ['+6 h', 360],
  ['+1 day', 1440],
]

/**
 * Developer panel to move the simulation clock, so hunger can be tried without waiting.
 * Only shown when the server says it has test hooks (GET /info testMode).
 */
export class DevClock extends HTMLElement {
  async connectedCallback() {
    // The page frame is on the page before GET /info has answered, so wait for it.
    await infoLoaded()
    if (!hasTestHooks()) {
      return
    }
    this.status = el('span', { class: 'muted', role: 'status' })
    this.replaceChildren(
      el('strong', {}, 'Dev clock '),
      ...STEPS.map(([label, minutes]) =>
        el('button', { class: 'secondary', onclick: () => this.advance(minutes) }, label)
      ),
      el('button', { class: 'secondary', onclick: () => this.reset() }, 'Reset'),
      this.status
    )
  }

  async advance(advanceMinutes) {
    try {
      await testHooks.advanceClock(advanceMinutes)
      this.status.textContent = ` Moved ${advanceMinutes} min. Reload the view to see the effect.`
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    } catch (error) {
      this.status.textContent = ` ${error.message}`
    }
  }

  async reset() {
    try {
      await testHooks.reset('demo')
      location.hash = '#/login'
      location.reload()
    } catch (error) {
      this.status.textContent = ` ${error.message}`
    }
  }
}

customElements.define('dev-clock', DevClock)
