import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'

const { loadInfo } = await import('../src/features.js')
const { creatureView } = await import('../src/views/creature.js')
const { moveTo } = await import('../src/services/creatures.js')

describe('[03-84] move: the service', () => {
  it('patches the creature with the new habitat and returns it', async () => {
    const calls = fakeFetch({ 'PATCH /creatures/7': { id: 7, habitatId: 3 } })
    assert.equal((await moveTo(7, 3)).habitatId, 3)
    assert.equal(calls[0].key, 'PATCH /creatures/7')
    assert.deepEqual(calls[0].body, { habitatId: 3 })
  })
})

const creature = {
  id: 7,
  name: 'Moss',
  speciesId: 'nacken',
  habitatId: 1,
  mood: 'content',
  hunger: 40,
}
const habitats = [
  { id: 1, name: 'Lake', type: 'lake', capacity: 3, creatureCount: 1, description: '' },
  { id: 3, name: 'Pond', type: 'lake', capacity: 3, creatureCount: 0, description: '' },
]

async function mount(moveAnswer) {
  location.hash = '/creatures/7'
  const calls = fakeFetch({
    'GET /info': { version: 't', storage: 'database', testMode: false, features: ['move'] },
    'GET /creatures/7': creature,
    'GET /creatures': [creature],
    'GET /species': [
      {
        id: 'nacken',
        name: 'Nacken',
        description: '',
        temper: 'dreamy',
        food: 'fish',
        likes: 'rain',
        habitatTypes: ['lake'],
        incompatibleWith: [],
      },
    ],
    'GET /habitats': habitats,
    'PATCH /creatures/7': moveAnswer,
  })
  await loadInfo()
  const view = await creatureView({ id: '7' })
  document.body.replaceChildren(view)
  await tick()
  return { view, calls }
}

function chooseAndMove(view, habitatId) {
  const select = view.querySelector('move-form select')
  select.value = String(habitatId)
  select.dispatchEvent(new Event('change'))
  view.querySelector('move-form form').dispatchEvent(new Event('submit', { cancelable: true }))
}

describe('[03-84] move in the creature view', () => {
  it('moves the creature and shows the new habitat', async () => {
    const { view, calls } = await mount({ ...creature, habitatId: 3 })
    assert.match(view.textContent, /Nacken in Lake/)
    chooseAndMove(view, 3)
    await tick()
    assert.deepEqual(calls.find((c) => c.key === 'PATCH /creatures/7').body, { habitatId: 3 })
    assert.match(view.textContent, /Nacken in Pond/)
  })

  it('shows the server message and stays where it was when the move is refused', async () => {
    const { view } = await mount([422, { error: { code: 'habitat_full', message: 'x' } }])
    chooseAndMove(view, 3)
    await tick()
    assert.match(view.querySelector('.error').textContent, /full/i)
    assert.match(view.textContent, /Nacken in Lake/)
  })
})
