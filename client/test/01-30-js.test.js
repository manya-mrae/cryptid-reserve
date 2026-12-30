import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { countBy, hungriest, retry, runAll, sleep, summarize } from '../src/exercises/js.js'

const creatures = [
  { name: 'Alva', speciesId: 'nacken', hunger: 40 },
  { name: 'Bo', speciesId: 'skogsra', hunger: 90 },
  { name: 'Cleo', speciesId: 'nacken', hunger: 65 },
]

describe('[01-30] modern JavaScript', () => {
  it('summarize picks three fields and defaults hunger to 0', () => {
    assert.deepEqual(summarize({ name: 'A', speciesId: 'x', mood: 'calm' }), {
      name: 'A',
      speciesId: 'x',
      hunger: 0,
    })
    assert.equal(summarize(creatures[0]).hunger, 40)
  })

  it('hungriest returns the top n without changing the input', () => {
    const copy = structuredClone(creatures)
    assert.deepEqual(
      hungriest(creatures, 2).map((c) => c.name),
      ['Bo', 'Cleo']
    )
    assert.deepEqual(creatures, copy)
  })

  it('countBy counts per value', () => {
    assert.deepEqual(countBy(creatures, 'speciesId'), { nacken: 2, skogsra: 1 })
    assert.deepEqual(countBy([], 'speciesId'), {})
  })

  it('sleep resolves later, not at once', async () => {
    const started = Date.now()
    await sleep(30)
    assert.ok(Date.now() - started >= 25)
  })

  it('runAll runs tasks at the same time and keeps the order', async () => {
    const started = Date.now()
    const results = await runAll([
      async () => (await sleep(40), 'a'),
      async () => (await sleep(40), 'b'),
      async () => 'c',
    ])
    assert.deepEqual(results, ['a', 'b', 'c'])
    assert.ok(Date.now() - started < 75, 'the tasks should not wait for each other')
  })

  it('retry tries again until it works', async () => {
    let calls = 0
    const result = await retry(async () => {
      calls++
      if (calls < 3) {
        throw new Error('not yet')
      }
      return 'ok'
    }, 5)
    assert.deepEqual([result, calls], ['ok', 3])
  })

  it('retry throws the last error when every attempt fails', async () => {
    let calls = 0
    await assert.rejects(
      retry(async () => {
        throw new Error(`fail ${++calls}`)
      }, 2),
      { message: 'fail 2' }
    )
  })
})
