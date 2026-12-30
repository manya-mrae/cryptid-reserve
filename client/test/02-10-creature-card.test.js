import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import './dom.js'

const { creatureCards } = await import('../src/components/creature-card.js')

describe('[02-10] creature-card', () => {
  const creature = {
    id: 7,
    name: 'Alva',
    speciesId: 'nacken',
    habitatId: 2,
    hunger: 45,
    mood: 'calm',
    strength: 6,
    ageDays: 3,
  }

  it('creature-card is a custom element', () => {
    assert.ok(
      customElements.get('creature-card'),
      'Define creature-card with customElements.define'
    )
  })

  it('shows the name, species and a picture for the species', () => {
    const list = creatureCards([creature], { nacken: { name: 'Näcken' } })
    document.body.append(list)
    const card = list.querySelector('creature-card')
    assert.equal(card.querySelector('h3').textContent, 'Alva')
    assert.match(card.textContent, /Näcken/)
    assert.equal(card.querySelector('creature-art').getAttribute('species'), 'nacken')
    assert.equal(card.querySelector('a').getAttribute('href'), '#/creatures/7')
    assert.equal(card.creature?.name, 'Alva', 'The list sets .creature on each card')
  })

  it('shows hunger as a meter and tells the mood', () => {
    const card = document.createElement('creature-card')
    document.body.append(card)
    card.creature = { ...creature, hunger: 90, mood: 'restless' }
    assert.equal(card.querySelector('meter').getAttribute('value'), '90')
    assert.match(card.textContent, /Restless/)
    assert.ok(card.querySelector('creature-art').classList.contains('mood-restless'))
  })

  it('shows strength and age', () => {
    const card = document.createElement('creature-card')
    document.body.append(card)
    card.creature = { ...creature, ageDays: 1 }
    assert.match(card.textContent, /Strength 6 of 100, 1 day old/)
  })

  it('draws a fallback picture for an unknown species', () => {
    const art = document.createElement('creature-art')
    art.setAttribute('species', 'dragon')
    document.body.append(art)
    assert.ok(art.classList.contains('species-unknown'))
  })
})
