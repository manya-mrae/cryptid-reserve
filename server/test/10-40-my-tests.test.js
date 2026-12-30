import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { startApp } from './app.js'
import { createHubDouble } from './hub-double.js'

// Your own tests of catching. The stand-in for the hub is described at the top of hub-double.js.
const hub = createHubDouble()
let app

describe('[10-40] catch: my tests', () => {
  before(async () => {
    app = await startApp({ hub })
  })
  after(() => app.stop())
  beforeEach(async () => {
    hub.reset()
    await app.reset()
    await app.login()
  })

  it('when the hub is down, a catch is 503 and no creature is made', async () => {
    assert.fail('Write this test (step 2)')
  })

  it('a full habitat is habitat_full before the hub is asked to catch', async () => {
    assert.fail('Write this test (step 2)')
  })
})
