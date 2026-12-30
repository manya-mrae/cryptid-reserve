import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { need } from './dom.js'

const run = (await need('02-20', '../src/components/habitat-panel.js')) ? describe : describe.skip

function make(attrs = {}) {
  const panel = document.createElement('habitat-panel')
  for (const [name, value] of Object.entries(attrs)) {
    panel.setAttribute(name, value)
  }
  panel.innerHTML = '<h2 slot="title">Blue Lake</h2><p>Two creatures</p>'
  document.body.replaceChildren(panel)
  return panel
}

run('[02-20] habitat-panel', () => {
  it('has a shadow root with a title slot and a default slot', () => {
    const panel = make()
    assert.ok(panel.shadowRoot)
    assert.ok(panel.shadowRoot.querySelector('slot[name=title]'))
    assert.ok(panel.shadowRoot.querySelector('slot:not([name])'))
  })

  it('keeps the page content as light DOM children, assigned to the slots', () => {
    const panel = make()
    const title = panel.shadowRoot.querySelector('slot[name=title]').assignedElements()
    assert.equal(title[0].textContent, 'Blue Lake')
    const body = panel.shadowRoot.querySelector('slot:not([name])').assignedElements()
    assert.match(body[0].textContent, /Two creatures/)
  })

  it('shows how full the habitat is and follows changes', () => {
    const panel = make({ count: '1', capacity: '3' })
    assert.equal(panel.shadowRoot.querySelector('.count').textContent, '1/3')
    panel.setAttribute('count', '2')
    assert.equal(panel.shadowRoot.querySelector('.count').textContent, '2/3')
  })
})
