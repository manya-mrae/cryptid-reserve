import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { choose, mount } from './adopt-helpers.js'

describe('[02-50] adopt-form', () => {
  it('sends nothing when the form is incomplete, and marks the fields', () => {
    const { form, heard, f } = mount()
    form.querySelector('form').requestSubmit()
    assert.equal(heard.length, 0)
    assert.match(form.querySelector('[role=alert]').textContent, /species/i)
    assert.ok(f.speciesId.hasAttribute('aria-invalid'))
    assert.ok(f.name.hasAttribute('aria-invalid'))
  })

  it('sends "adopt" with the values once they look valid', () => {
    const { form, heard, f } = mount()
    choose(f, 'speciesId', 'nacken')
    choose(f, 'habitatId', '2')
    f.name.value = ' Nix '
    form.querySelector('form').requestSubmit()
    assert.deepEqual(heard, [{ name: 'Nix', speciesId: 'nacken', habitatId: 2 }])
  })
})
