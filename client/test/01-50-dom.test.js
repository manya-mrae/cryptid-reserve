import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'

const { createCreatureCard } = await import('../src/components/creature-card.js')
const { overviewView } = await import('../src/views/overview.js')

describe('[01-50] createCreatureCard', () => {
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

  it('builds a card with name, species and a link to the creature', () => {
    const card = createCreatureCard(creature, 'Näcken')
    assert.equal(card.querySelector('h3').textContent, 'Alva')
    assert.match(card.textContent, /Näcken/)
    assert.equal(card.querySelector('a').getAttribute('href'), '#/creatures/7')
  })

  it('shows the hunger as a meter and the mood as text', () => {
    const card = createCreatureCard(creature, 'Näcken')
    assert.equal(card.querySelector('meter').getAttribute('value'), '45')
    assert.match(card.textContent, /Calm, hunger 45/)
  })

  it('falls back to the species id when the name is unknown', () => {
    const card = createCreatureCard(creature)
    assert.equal(card.querySelector('h3').textContent, 'Alva')
    assert.match(card.textContent, /nacken/)
  })
})

describe('[01-50] overviewView', () => {
  const habitats = [
    { id: 1, name: 'Lake', type: 'lake', capacity: 3, creatureCount: 1 },
    { id: 2, name: 'Bog', type: 'bog', capacity: 3, creatureCount: 0 },
  ]
  const creature = {
    id: 7,
    name: 'Moss',
    speciesId: 'nacken',
    habitatId: 1,
    mood: 'calm',
    hunger: 50,
  }

  async function mount(creatures) {
    fakeFetch({
      'GET /reserve': { name: 'Valley of Mists' },
      'GET /weather': [503, { error: { code: 'unavailable', message: 'x' } }],
      'GET /habitats': habitats,
      'GET /creatures': creatures,
      'GET /species': [{ id: 'nacken', name: 'Näcken' }],
    })
    const view = await overviewView()
    document.body.replaceChildren(view)
    await tick()
    return view
  }

  it('shows the reserve name and how many creatures and habitats there are', async () => {
    const view = await mount([creature])
    assert.equal(view.querySelector('h1').textContent, 'Valley of Mists')
    assert.match(view.textContent, /1 creature in 2 habitats\./)
  })

  it('has one section per habitat, with the creatures that live there as cards', async () => {
    const view = await mount([creature])
    const headings = [...view.querySelectorAll('h2')].map((h) => h.textContent)
    assert.match(headings[0], /Lake/)
    assert.match(headings[1], /Bog/)
    assert.equal(view.querySelectorAll('creature-card').length, 1)
    assert.match(view.querySelector('creature-card').textContent, /Moss/)
  })

  it('invites the first adoption when there are no creatures', async () => {
    const view = await mount([])
    assert.match(view.textContent, /0 creatures in 2 habitats/)
    assert.match(view.textContent, /Adopt your first creature/)
  })
})
