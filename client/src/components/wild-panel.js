import '../components/creature-art.js'
import { formatTime, growthText } from '../util/format.js'
import { weatherSvg } from '../util/weather-icon.js'
import { el } from '../util/el.js'
import { weatherText, windWarning } from '../util/hub-view.js'

/**
 * The information panel next to the hub map. Set `.selection` to
 *   { kind: 'wild', creature, options }   a wild creature and the habitats it could be put in (null: no actions)
 *   { kind: 'reserve', reserve, own }     a reserve
 *   null                                   nothing chosen
 * and `.message` to { text, error } for the answer to the last action. `.footer` is an element kept last in the panel,
 * whatever is chosen (the view puts the trophy shelf there). Sends `catch` { id, habitatId, name }
 * and `spot` { id }. The view does the talking to the server.
 */
export class WildPanel extends HTMLElement {
  #selection = null
  #message = null
  #busy = false
  #footer = null

  connectedCallback() {
    this.className = 'card stack'
    this.status = el('p', { role: 'alert' })
    this.render()
  }

  set selection(value) {
    this.#selection = value
    this.render()
  }

  set footer(value) {
    this.#footer = value
    this.render()
  }

  set message(value) {
    this.#message = value
    this.drawMessage()
  }

  set busy(value) {
    this.#busy = value
    this.querySelectorAll('button[data-act]').forEach((b) =>
      b.setAttribute('aria-disabled', String(value))
    )
  }

  drawMessage() {
    if (!this.status) {
      return
    }
    this.status.className = this.#message?.error ? 'error' : 'muted'
    this.status.textContent = this.#message?.text ?? ''
  }

  render() {
    if (!this.status) {
      return
    }
    const selection = this.#selection
    let body
    if (selection?.kind === 'wild') {
      body = this.wild(selection)
    } else if (selection?.kind === 'reserve') {
      body = this.reserve(selection)
    } else {
      body = el(
        'p',
        { class: 'muted' },
        'Choose a reserve or a wild creature on the map or in the list.'
      )
    }
    this.replaceChildren(
      ...[el('h2', {}, 'Details'), body, this.status, this.#footer].filter(Boolean)
    )
    this.drawMessage()
  }

  wild({ creature, options }) {
    const info = el(
      'div',
      { class: 'stack' },
      el('creature-art', { species: creature.speciesId, mood: 'content' }),
      el('h3', {}, `${creature.name} the ${creature.speciesName}`),
      el(
        'dl',
        {},
        el('dt', {}, 'Strength and age'),
        el('dd', {}, growthText(creature)),
        el('dt', {}, 'Seen near'),
        el('dd', {}, creature.near),
        el('dt', {}, 'Comes from'),
        el('dd', {}, creature.origin ?? 'the wilderness')
      ),
      creature.info ? el('p', {}, creature.info) : null
    )
    return el(
      'div',
      { class: `stack ${creature.catchable ? '' : 'rare'}` },
      info,
      options ? this.actions(creature, options) : null
    )
  }

  actions(creature, options) {
    if (!creature.catchable) {
      return el(
        'button',
        {
          'data-act': 'spot',
          'aria-disabled': String(this.#busy),
          onclick: () => this.act(() => this.emit('spot', { id: creature.id })),
        },
        'Spot it (add to trophies)'
      )
    }
    if (options.length === 0) {
      return el(
        'p',
        { class: 'muted' },
        'None of your habitats suits this species right now (no room, a bad neighbour or the wrong kind).'
      )
    }
    const select = el(
      'select',
      { id: 'catch-habitat' },
      options.map((habitat) => el('option', { value: habitat.id }, habitat.name))
    )
    const name = el('input', { id: 'catch-name', maxlength: '20', placeholder: creature.name })
    return el(
      'div',
      { class: 'row end' },
      el('label', {}, 'Put it in ', select),
      el('label', {}, 'Name (optional) ', name),
      el(
        'button',
        {
          'data-act': 'catch',
          'aria-disabled': String(this.#busy),
          onclick: () =>
            this.act(() =>
              this.emit('catch', {
                id: creature.id,
                habitatId: Number(select.value),
                name: name.value.trim(),
              })
            ),
        },
        'Catch it'
      )
    )
  }

  reserve({ reserve, own }) {
    const active = reserve.status === 'active'
    const { weather } = reserve
    return el(
      'div',
      { class: 'stack reserve-details' },
      el(
        'h3',
        {},
        reserve.name,
        own ? el('span', { class: 'badge badge-own' }, 'Your reserve') : null
      ),
      own ? el('p', { class: 'muted' }, 'This is what the other reserves see of yours.') : null,
      el(
        'p',
        { class: `reserve-weather${windWarning(weather) ? ' warning' : ''}` },
        weather ? weatherSvg(weather.condition) : null,
        weather ? ` ${weatherText(weather)}` : 'No weather shared'
      ),
      reserve.creatures.length === 0
        ? el('p', { class: 'muted' }, 'No creatures yet.')
        : el(
            'ul',
            { class: 'residents', 'aria-label': 'Creatures' },
            reserve.creatures.map((c) =>
              el(
                'li',
                {},
                el('creature-art', { species: c.speciesId, mood: c.mood }),
                el('strong', {}, c.name),
                el('span', { class: 'muted' }, `${c.speciesName ?? c.speciesId}, ${c.mood}`),
                el('span', { class: 'muted' }, `strength ${c.strength}`)
              )
            )
          ),
      el(
        'dl',
        {},
        el('dt', {}, 'Status'),
        el('dd', {}, active ? 'Active now' : `Quiet since ${formatTime(reserve.lastSeenAt)}`),
        el('dt', {}, 'Last seen'),
        el('dd', {}, formatTime(reserve.lastSeenAt)),
        el('dt', {}, 'Trophies'),
        el('dd', {}, reserve.trophies.length === 0 ? 'None yet' : reserve.trophies.join(', '))
      )
    )
  }

  /** A button that ignores clicks while a request runs (aria-disabled keeps the focus, like Feed does). */
  act(fn) {
    if (!this.#busy) {
      fn()
    }
  }

  emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail }))
  }
}

customElements.define('wild-panel', WildPanel)
