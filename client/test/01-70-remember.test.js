import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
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

beforeEach(() => localStorage.clear())

describe('[01-70] remember the filter', () => {
  it('stores the chosen type in localStorage', async () => {
    const view = await mount()
    view.querySelector('.filter button[data-type=bog]').click()
    assert.equal(localStorage.getItem('habitat-filter'), 'bog')
  })

  it('applies the remembered type when the page is built again', async () => {
    localStorage.setItem('habitat-filter', 'lake')
    const view = await mount()
    assert.deepEqual(visible(view), ['lake'])
  })

  it('ignores a stored value that is not a habitat type, and keeps remembering', async () => {
    localStorage.setItem('habitat-filter', 'swamp')
    const view = await mount()
    assert.deepEqual(visible(view), ['lake', 'bog'])
    view.querySelector('.filter button[data-type=lake]').click()
    assert.equal(localStorage.getItem('habitat-filter'), 'lake')
  })
})
