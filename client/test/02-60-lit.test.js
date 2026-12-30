import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { need } from './dom.js'

await import('../src/components/creature-card.js')
const ready = await need('02-60', '../src/components/creature-card-lit.js')
const run = ready ? describe : describe.skip

run('[02-60] creature-card in Lit', () => {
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

  async function draw(tag) {
    const card = document.createElement(tag)
    document.body.append(card)
    card.speciesName = 'Näcken'
    card.creature = creature
    await card.updateComplete
    return card
  }

  it('is a custom element that draws the same content as creature-card', async () => {
    assert.ok(customElements.get('creature-card-lit'), 'Define creature-card-lit')
    const plain = document.createElement('creature-card')
    document.body.append(plain)
    plain.speciesName = 'Näcken'
    plain.creature = creature
    const lit = await draw('creature-card-lit')
    const text = (card) => card.textContent.replace(/\s/g, '') // Lit's template adds some spaces
    assert.equal(text(lit), text(plain))
    assert.equal(lit.querySelector('a').getAttribute('href'), '#/creatures/7')
    assert.equal(lit.querySelector('creature-art').getAttribute('species'), 'nacken')
  })

  it('changes only what changed when the creature changes', async () => {
    const card = await draw('creature-card-lit')
    const title = card.querySelector('h3')
    card.creature = { ...creature, hunger: 90, mood: 'restless' }
    await card.updateComplete
    assert.equal(card.querySelector('meter').getAttribute('value'), '90')
    assert.match(card.textContent, /Restless/)
    assert.equal(card.querySelector('h3'), title, 'The same <h3> element is kept')
  })

  it('draws in the light DOM', async () => {
    const card = await draw('creature-card-lit')
    assert.equal(card.shadowRoot, null)
    assert.ok(card.querySelector('meter'))
  })
})
