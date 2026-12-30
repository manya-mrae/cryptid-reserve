import assert from 'node:assert/strict'
import { describe, it, mock } from 'node:test'
import { fakeFetch, tick } from './dom.js'

await import('../src/components/toast-area.js')
const { notify } = await import('../src/util/notify.js')
const { loadInfo } = await import('../src/features.js')
const { creatureView } = await import('../src/views/creature.js')

function area() {
  const element = document.createElement('toast-area')
  document.body.replaceChildren(element)
  return element
}

describe('[03-80] toast area', () => {
  it('shows a message in a polite live region', () => {
    const toasts = area()
    toasts.add('Saved.')
    const region = toasts.querySelector('[aria-live=polite]')
    assert.match(region.querySelector('.toast').textContent, /Saved\./)
  })

  it('closes a message with its button', () => {
    const toasts = area()
    toasts.add('Saved.')
    toasts.querySelector('.toast button').click()
    assert.equal(toasts.querySelector('.toast'), null)
  })

  it('removes a message after a while, but keeps a problem', () => {
    mock.timers.enable({ apis: ['setTimeout'] })
    try {
      const toasts = area()
      toasts.add('Saved.')
      toasts.add('Could not save.', 'error')
      mock.timers.tick(10000)
      const left = [...toasts.querySelectorAll('.toast')]
      assert.equal(left.length, 1)
      assert.equal(left[0].dataset.kind, 'error')
    } finally {
      mock.timers.reset()
    }
  })
})

describe('[03-80] notify', () => {
  it('puts the text in the toast area of the page', () => {
    const toasts = area()
    notify('Hello.')
    assert.match(toasts.textContent, /Hello\./)
    assert.equal(toasts.querySelector('.toast').dataset.kind, 'success')
  })

  it('does nothing when the page has no toast area', () => {
    document.body.replaceChildren()
    assert.doesNotThrow(() => notify('Hello.'))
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

async function mount(table) {
  location.hash = '/creatures/7'
  fakeFetch({
    'GET /info': { version: 't', storage: 'database', testMode: false, features: [] },
    'GET /creatures/7': creature,
    'GET /creatures': [creature],
    'GET /species': [],
    'GET /habitats': [],
    ...table,
  })
  await loadInfo()
  const view = await creatureView({ id: '7' })
  const toasts = area()
  document.body.prepend(view)
  await tick()
  return { view, toasts }
}

const button = (view, text) =>
  [...view.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

describe('[03-80] messages in the creature view', () => {
  it('says that a creature was released', async () => {
    const { view, toasts } = await mount({ 'DELETE /creatures/7': null })
    button(view, 'Release for good').click()
    button(view, 'Yes, release').click()
    await tick()
    assert.match(toasts.textContent, /Moss was released\./)
  })

  it('says that a creature was renamed', async () => {
    const { view, toasts } = await mount({ 'PATCH /creatures/7': { ...creature, name: 'Fern' } })
    view.querySelector('h1 button').click()
    view.querySelector('h1 input').value = 'Fern'
    view.querySelector('h1 form').dispatchEvent(new Event('submit', { cancelable: true }))
    await tick()
    assert.match(toasts.textContent, /Renamed to Fern\./)
  })
})
