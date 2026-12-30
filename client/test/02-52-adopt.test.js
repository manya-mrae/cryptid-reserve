import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'
import { adoptView } from '../src/views/adopt.js'
import { choose, creatures, habitats, species } from './adopt-helpers.js'

describe('[02-52] adopt view', () => {
  const table = { 'GET /species': species, 'GET /habitats': habitats, 'GET /creatures': creatures }

  async function open(extra) {
    const calls = fakeFetch({ ...table, ...extra })
    const view = await adoptView()
    document.body.replaceChildren(view)
    const form = view.querySelector('adopt-form')
    const f = form.querySelector('form').elements
    choose(f, 'speciesId', 'nacken')
    choose(f, 'habitatId', '2')
    f.name.value = 'Nix'
    form.querySelector('form').requestSubmit()
    await tick(50)
    return { calls, form }
  }

  it('posts the creature', async () => {
    const created = {
      id: 9,
      name: 'Nix',
      speciesId: 'nacken',
      habitatId: 2,
      hunger: 50,
      mood: 'calm',
    }
    const { calls } = await open({ 'POST /creatures': [201, created] })
    assert.deepEqual(calls.find((c) => c.key === 'POST /creatures').body, {
      speciesId: 'nacken',
      habitatId: 2,
      name: 'Nix',
    })
  })

  it('shows the server rule when it says no, and lets the user try again', async () => {
    const error = { error: { code: 'habitat_full', message: 'Full.' } }
    const { form } = await open({ 'POST /creatures': [422, error] })
    assert.match(form.querySelector('[role=alert]').textContent, /full/i)
    assert.equal(form.querySelector('button').disabled, false)
  })
})
