import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { startApp } from './app.js'
import { createHubDouble } from './hub-double.js'

// Your own tests of spotting and the trophies. The stand-in for the hub is described at the top of hub-double.js.
const hub = createHubDouble()
let app

describe('[10-20] spot: my tests', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    hub.reset()
    await app.reset()
    await app.login()
  })

  it('when the hub is down, a spot is 503 and no trophy is kept', async () => {
    assert.fail('Write this test (step 3)')
  })

  it('spotting the same species twice gives one trophy', async () => {
    assert.fail('Write this test (step 3)')
  })
})
