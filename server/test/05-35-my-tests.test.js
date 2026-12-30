import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { moodOf } from '../src/simulation/hunger.js'

describe('[05-35] moodOf', () => {
  it('is content below 40', () => {
    assert.equal(moodOf(0), 'content')
    assert.equal(moodOf(39), 'content')
  })

  it('is calm from 40 to 70', () => {
    assert.equal(moodOf(40), 'calm')
    assert.equal(moodOf(70), 'calm')
  })
})

describe('[05-35] reportedHunger', () => {
  it('rounds down to whole points', () => {
    assert.fail('Write this test (step 3)')
  })
})

describe('[05-35] POST /creatures', () => {
  it('needs a login', () => {
    assert.fail('Write this test (step 4)')
  })

  it('refuses a habitat of the wrong type', () => {
    assert.fail('Write this test (step 5)')
  })
})
