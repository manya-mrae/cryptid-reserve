import './creature-art.js'
import { el } from '../util/el.js'
import { capitalize, growthText } from '../util/format.js'

export function createCreatureCard(c, speciesName) {
  return el(
    'creature-card',
    {},
    el('creature-art', {
      species: c.speciesId,
      mood: c.mood,
    }),
    el('h3', {}, el('a', { href: `#/creatures/${c.id}` }, c.name)),
    el('span', { class: 'muted' }, speciesName ?? c.speciesId),
    el('meter', {
      min: 0,
      max: 100,
      value: c.hunger,
      'aria-label': `Hunger ${c.hunger} of 100`,
    }),
    el('span', {}, `${capitalize(c.mood)}, hunger ${c.hunger}`),
    el('span', { class: 'muted' }, growthText(c))
  )
}

export class CreatureCard extends HTMLElement {
  #creature
  #speciesName

  set creature(creature) {
    this.#creature = creature
    this.render()
  }

  get creature() {
    return this.#creature
  }

  set speciesName(speciesName) {
    this.#speciesName = speciesName
    this.render()
  }

  connectedCallback() {
    this.render()
  }

  render() {
    if (this.#creature) {
      this.replaceChildren(...createCreatureCard(this.#creature, this.#speciesName).children)
    }
  }
}

customElements.define('creature-card', CreatureCard)

export function creatureCards(creatures, speciesById) {
  if (creatures.length === 0) {
    return el(
      'p',
      { class: 'muted' },
      'No creatures yet. ',
      el('a', { href: '#/adopt' }, 'Adopt one')
    )
  }

  return el(
    'ul',
    { class: 'cards' },
    creatures.map((creature) =>
      el(
        'li',
        {},
        el('creature-card', {
          '.speciesName': speciesById[creature.speciesId]?.name,
          '.creature': creature,
        })
      )
    )
  )
}
