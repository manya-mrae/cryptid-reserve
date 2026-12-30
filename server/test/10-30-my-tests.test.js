import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { startApp } from './app.js'
import { createHubDouble } from './hub-double.js'

// Your own tests of letting a creature out. The stand-in for the hub is described at the top of hub-double.js.
const hub = createHubDouble()
let app

describe('[10-30] let out: my tests', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    hub.reset()
    await app.reset()
    await app.login()
  })

  it('when the hub is down, a let-out is 503 and the creature stays', async () => {
    assert.fail('Write this test (step 2)')
  })

  it('a creature that is let out cannot be let out again', async () => {
    assert.fail('Write this test (step 2)')
  })
})
