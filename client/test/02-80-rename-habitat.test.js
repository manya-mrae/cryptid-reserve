import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'

const { loadInfo } = await import('../src/features.js')
const { habitatsView } = await import('../src/views/habitats.js')

describe('[02-80] rename a habitat', () => {
  const habitats = [
    { id: 1, name: 'Mossmyren', type: 'bog', capacity: 4, creatureCount: 0, description: 'Bog.' },
  ]
  const table = { 'GET /habitats': habitats, 'GET /creatures': [], 'GET /species': [] }

  async function open(features, extra = {}) {
    const calls = fakeFetch({
      'GET /info': { version: 't', storage: 'database', testMode: false, features },
      ...table,
      ...extra,
    })
    await loadInfo()
    const view = await habitatsView()
    document.body.replaceChildren(view)
    return { view, calls }
  }

  function startEditing(view) {
    const button = view.querySelector('h2 button')
    assert.ok(
      button,
      'The habitat name should be a button you can click when the server has habitat-rename'
    )
    button.click()
  }

  it('has no rename button without the feature', async () => {
    const { view } = await open([])
    assert.equal(view.querySelector('editable-name'), null)
  })

  it('renames the habitat without reloading the page', async () => {
    const { view, calls } = await open(['habitat-rename'], {
      'PATCH /habitats/1': { ...habitats[0], name: 'Deep Bog' },
    })
    startEditing(view)
    view.querySelector('h2 input').value = 'Deep Bog'
    view.querySelector('h2 form').requestSubmit()
    await tick()
    assert.deepEqual(calls.find((c) => c.key === 'PATCH /habitats/1').body, { name: 'Deep Bog' })
    assert.match(view.querySelector('h2').textContent, /Deep Bog/)
  })

  it('allows 40 characters for a habitat, not 41', async () => {
    const { view, calls } = await open(['habitat-rename'])
    startEditing(view)
    view.querySelector('h2 input').value = 'x'.repeat(41)
    view.querySelector('h2 form').requestSubmit()
    assert.ok(!calls.some((c) => c.key.startsWith('PATCH')))
    assert.match(view.querySelector('h2 [role=alert]').textContent, /2 to 40/)
  })

  it('shows the server message and stays in edit mode when the server says no', async () => {
    const { view } = await open(['habitat-rename'], {
      'PATCH /habitats/1': [
        422,
        { error: { code: 'invalid_name', message: 'That name is taken.' } },
      ],
    })
    startEditing(view)
    view.querySelector('h2 input').value = 'Deep Bog'
    view.querySelector('h2 form').requestSubmit()
    await tick()
    assert.match(view.querySelector('h2 [role=alert]').textContent, /taken/)
    assert.ok(view.querySelector('h2 input'), 'Stays in edit mode so the user can try again')
  })
})
