import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'

const { loadInfo } = await import('../src/features.js')
const { creatureView } = await import('../src/views/creature.js')
const { feed } = await import('../src/services/creatures.js')
const { messageFor } = await import('../src/util/errors.js')

describe('[03-30] feed', () => {
  it('posts to the feed endpoint and returns the creature', async () => {
    const calls = fakeFetch({ 'POST /creatures/7/feed': { id: 7, hunger: 20 } })
    assert.equal((await feed(7)).hunger, 20)
    assert.equal(calls[0].key, 'POST /creatures/7/feed')
  })

  it('turns not_hungry into a friendly message', async () => {
    fakeFetch({
      'POST /creatures/7/feed': [422, { error: { code: 'not_hungry', message: 'No.' } }],
    })
    await assert.rejects(feed(7), (error) => {
      assert.match(messageFor(error), /not hungry/i)
      return true
    })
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

async function mount(feedAnswer) {
  location.hash = '/creatures/7'
  const calls = fakeFetch({
    'GET /info': { version: 't', storage: 'database', testMode: false, features: [] },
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
    'GET /habitats': [
      { id: 1, name: 'Lake', type: 'lake', capacity: 3, creatureCount: 1, description: '' },
    ],
    'POST /creatures/7/feed': feedAnswer,
  })
  await loadInfo()
  const view = await creatureView({ id: '7' })
  document.body.replaceChildren(view)
  await tick()
  return {
    view,
    calls,
    feedButton: [...view.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Feed'),
  }
}

describe('[03-30] feed in the creature view', () => {
  it('feeds and shows the new hunger', async () => {
    const { view, calls, feedButton } = await mount({ ...creature, hunger: 10 })
    assert.match(view.textContent, /hunger 40/)
    feedButton.click()
    await tick()
    assert.ok(calls.some((c) => c.key === 'POST /creatures/7/feed'))
    assert.match(view.textContent, /hunger 10/)
  })

  it('shows a friendly message when the creature is not hungry', async () => {
    const { view, feedButton } = await mount([422, { error: { code: 'not_hungry', message: 'x' } }])
    feedButton.click()
    await tick()
    assert.match(view.querySelector('.error').textContent, /not hungry/i)
    assert.match(view.textContent, /hunger 40/, 'nothing changed')
  })

  it('turns the Feed button on again afterwards, also after an error', async () => {
    const { feedButton } = await mount([422, { error: { code: 'not_hungry', message: 'x' } }])
    feedButton.click()
    assert.equal(feedButton.getAttribute('aria-disabled'), 'true', 'off while the request runs')
    await tick()
    assert.equal(feedButton.getAttribute('aria-disabled'), 'false')
  })
})
