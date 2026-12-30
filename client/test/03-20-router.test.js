import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { fakeFetch, tick } from './dom.js'
import { el } from '../src/util/el.js'

const auth = await import('../src/auth.js')
const { addRoute, matchRoute, setNotFound, start } = await import('../src/router.js')

describe('[03-20] matchRoute', () => {
  it('matches exact paths and the root', () => {
    assert.deepEqual(matchRoute('/habitats', '/habitats'), {})
    assert.deepEqual(matchRoute('/', '/'), {})
  })

  it('reads parameters', () => {
    assert.deepEqual(matchRoute('/creatures/:id', '/creatures/7'), { id: '7' })
    assert.deepEqual(matchRoute('/creatures/:id', '/creatures/a%20b'), { id: 'a b' })
  })

  it('does not match other shapes', () => {
    assert.equal(matchRoute('/creatures/:id', '/creatures'), null)
    assert.equal(matchRoute('/creatures/:id', '/habitats/7'), null)
    assert.equal(matchRoute('/habitats', '/habitats/1'), null)
  })
})

describe('[03-20] the router shows the right view', () => {
  const main = document.createElement('main')

  before(async () => {
    fakeFetch({ 'GET /auth/me': { id: 1, username: 'alva', reserveName: 'Valley of Mists' } })
    await auth.loadUser()
    addRoute('/things/:id', ({ id }) => el('p', {}, `Thing ${id}`), { title: 'Thing' })
    setNotFound(() => el('p', {}, 'Nothing here'))
    document.body.replaceChildren(main)
    location.hash = '#/things/42'
    await start(main)
  })

  it('passes the parameters of the path on to the view', () => {
    assert.match(main.textContent, /Thing 42/)
  })

  it('shows the not-found view for a path that matches nothing', async () => {
    location.hash = '#/nowhere'
    await tick()
    assert.match(main.textContent, /Nothing here/)
  })
})
