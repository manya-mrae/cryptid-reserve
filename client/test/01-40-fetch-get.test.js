import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import './dom.js'

const habitatService = await import('../src/services/habitats.js')
const creatureService = await import('../src/services/creatures.js')

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

/** A fetch that records what it was asked and answers with one status and body. */
function answer(status, body) {
  const seen = []
  globalThis.fetch = async (url, init = {}) => {
    seen.push({ url: String(url), method: init.method ?? 'GET', credentials: init.credentials })
    return new Response(JSON.stringify(body), { status })
  }
  return seen
}

const lists = [
  ['habitats', '/api/habitats', habitatService, [{ id: 1, name: 'Lake' }]],
  ['creatures', '/api/creatures', creatureService, [{ id: 7, name: 'Nacken' }]],
]

describe('[01-40] fetch GET', () => {
  for (const [name, url, service, data] of lists) {
    it(`${name}: list() fetches ${url} with the cookie and returns the JSON`, async () => {
      const seen = answer(200, data)
      assert.deepEqual(await service.list(), data)
      assert.equal(seen.length, 1)
      assert.equal(seen[0].url, url)
      assert.equal(seen[0].method, 'GET')
      assert.equal(seen[0].credentials, 'include')
    })

    it(`${name}: list() rejects when the server answers with an error status`, async () => {
      answer(500, { oops: true })
      await assert.rejects(service.list(), (error) => {
        assert.ok(error instanceof Error)
        assert.match(error.message, /500/)
        return true
      })
    })
  }
})
