import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'

const { loadInfo } = await import('../src/features.js')
const { mapView } = await import('../src/views/map.js')

const reserve = { name: 'Valley of Mists', location: { lat: 56.9, lon: 14.8 } }

async function mount(table, features = ['relocate']) {
  const calls = fakeFetch({
    'GET /info': { version: 't', storage: 'database', testMode: false, features },
    'GET /reserve': reserve,
    ...table,
  })
  await loadInfo()
  const view = await mapView()
  document.body.replaceChildren(view)
  await tick()
  return { view, calls }
}

function pickTown(view, name) {
  const select = view.querySelector('select')
  select.value = name
  select.dispatchEvent(new Event('change'))
}

describe('[03-82] move the reserve', () => {
  it('saves a chosen town with PUT /reserve/location', async () => {
    const { view, calls } = await mount({ 'PUT /reserve/location': { lat: 56.7, lon: 16.4 } })
    pickTown(view, 'Kalmar')
    assert.equal(view.querySelector('button').disabled, false)
    view.querySelector('button').click()
    await tick()
    assert.deepEqual(calls.find((c) => c.key === 'PUT /reserve/location').body, {
      lat: 56.7,
      lon: 16.4,
    })
    assert.match(view.textContent, /Location saved/)
    assert.match(view.textContent, /saved at 56\.7 N, 16\.4 E/)
  })

  it('shows the server error when saving fails', async () => {
    const { view } = await mount({
      'PUT /reserve/location': [422, { error: { code: 'outside_bounds', message: 'x' } }],
    })
    pickTown(view, 'Kalmar')
    view.querySelector('button').click()
    await tick()
    assert.match(view.querySelector('[role=alert]').textContent, /outside Sweden/)
  })
})
