import * as weatherService from '../services/weather.js'
import { el } from '../util/el.js'
import { messageFor } from '../util/errors.js'
import { capitalize } from '../util/format.js'

/**
 * Shows the weather at the reserve. Unlike most components it fetches its own data: the weather may
 * be unavailable (503), and that must never stop the page around it. It then shows a calm text.
 */
export class WeatherPanel extends HTMLElement {
  async connectedCallback() {
    this.setAttribute('aria-live', 'polite')
    this.replaceChildren(el('span', { class: 'muted' }, 'Loading weather…'))
    try {
      const w = await weatherService.get()
      this.replaceChildren(
        el('strong', {}, `${w.temperatureC} °C`),
        ` ${capitalize(w.condition)}, wind ${w.windMs} m/s `,
        el('span', { class: 'muted' }, `(${w.source})`)
      )
    } catch (error) {
      this.replaceChildren(el('span', { class: 'muted' }, messageFor(error)))
    }
  }
}

customElements.define('weather-panel', WeatherPanel)
