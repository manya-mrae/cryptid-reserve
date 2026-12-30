import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loadContract } from '../src/contract.js'
import { createCoverage } from '../src/coverage.js'

// A request that ends up in the route `path`, answered at once.
function call(coverage, method, path, client = 'web') {
  const req = { method, route: path ? { path } : undefined, get: () => client }
  const listeners = []
  coverage.middleware(req, { on: (_, fn) => listeners.push(fn) }, () => {})
  listeners.forEach((fn) => fn())
}

describe('coverage', () => {
  it('counts only requests from the web client', () => {
    const c = createCoverage(['/creatures'])
    call(c, 'GET', '/creatures', null)
    call(c, 'GET', '/creatures', 'curl')
    assert.deepEqual(c.snapshot().operations, [])
  })

  const coverage = createCoverage(['/creatures/{creatureId}', '/creatures'])

  it('counts per method and contract path, however the route names its parameter', () => {
    call(coverage, 'GET', '/creatures/:id')
    call(coverage, 'GET', '/creatures/:creatureId')
    call(coverage, 'POST', '/creatures')
    const { operations } = coverage.snapshot()
    assert.deepEqual(
      operations.sort((a, b) => a.method.localeCompare(b.method)),
      [
        { method: 'GET', path: '/creatures/{creatureId}', count: 2 },
        { method: 'POST', path: '/creatures', count: 1 },
      ]
    )
  })

  it('ignores requests no route handled, the /__ helpers and paths outside the contract', () => {
    call(coverage, 'GET', undefined)
    call(coverage, 'POST', '/__reset')
    call(coverage, 'GET', '/openapi.json')
    assert.equal(coverage.snapshot().operations.length, 2)
  })

  it('starts over on reset', () => {
    coverage.reset()
    assert.deepEqual(coverage.snapshot().operations, [])
  })
})

describe('contract files', () => {
  it('loads the yaml, the same thing as json, and its paths', () => {
    const contract = loadContract()
    assert.match(contract.yaml, /^openapi: 3/)
    assert.equal(contract.json.openapi.slice(0, 1), '3')
    assert.ok(contract.paths.includes('/creatures/{creatureId}'))
  })
})
