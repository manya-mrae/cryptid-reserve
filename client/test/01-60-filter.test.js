import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'

const { loadInfo } = await import('../src/features.js')
const { habitatsView } = await import('../src/views/habitats.js')

const habitats = [
  { id: 1, name: 'Lake', type: 'lake', description: '', capacity: 3, creatureCount: 0 },
  { id: 2, name: 'Bog', type: 'bog', description: '', capacity: 3, creatureCount: 0 },
]

async function mount() {
  fakeFetch({
    'GET /info': { version: 't', storage: 'database', testMode: false, features: [] },
    'GET /habitats': habitats,
    'GET /creatures': [],
    'GET /species': [],
  })
  await loadInfo()
  const view = await habitatsView()
  document.body.replaceChildren(view)
  await tick()
  return view
}
const visible = (view) =>
  [...view.querySelectorAll('[data-type]:not(button)')]
    .filter((a) => !a.hidden)
    .map((a) => a.dataset.type)
const press = (view, type) => view.querySelector(`.filter button[data-type=${type}]`).click()

describe('[01-60] habitat filter', () => {
  it('has a button for all and one per habitat type', async () => {
    const view = await mount()
    const labels = [...view.querySelectorAll('.filter button')].map((b) => b.textContent)
    assert.deepEqual(labels, ['all', 'lake', 'bog'])
  })

  it('shows only the chosen type, and everything again with all', async () => {
    const view = await mount()
    press(view, 'bog')
    assert.deepEqual(visible(view), ['bog'])
    press(view, 'all')
    assert.deepEqual(visible(view), ['lake', 'bog'])
  })

  it('marks the pressed button for screen readers', async () => {
    const view = await mount()
    press(view, 'lake')
    const pressed = [...view.querySelectorAll('.filter button')].filter(
      (b) => b.getAttribute('aria-pressed') === 'true'
    )
    assert.deepEqual(
      pressed.map((b) => b.textContent),
      ['lake']
    )
  })
})
