import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loadConfig } from '../src/config.js'

describe('config', () => {
  it('opens the hooks in TEST_MODE and MOCK_MODE but never in production', () => {
    assert.equal(loadConfig({}).hooksOpen, false)
    assert.equal(loadConfig({ TEST_MODE: '1' }).hooksOpen, true)
    assert.equal(loadConfig({ MOCK_MODE: '1' }).hooksOpen, true)
    assert.throws(
      () => loadConfig({ MOCK_MODE: '1', NODE_ENV: 'production', JWT_SECRET: 'x' }),
      /production/
    )
    assert.throws(() => loadConfig({ TEST_MODE: '1', MOCK_MODE: '1' }), /exclude/)
  })

  it('checks the mock settings', () => {
    assert.equal(loadConfig({ MOCK_WEATHER: 'snow' }).fixedWeather.temperatureC, -3)
    assert.throws(() => loadConfig({ MOCK_WEATHER: 'hail' }), /MOCK_WEATHER/)
    assert.throws(() => loadConfig({ MOCK_FAIL: '2' }), /MOCK_FAIL/)
    assert.throws(() => loadConfig({ MOCK_DELAY: 'slow' }), /MOCK_DELAY/)
  })
})

describe('hub settings', () => {
  const hub = { HUB_URL: 'http://127.0.0.1:4100/', HUB_TOKEN: 't' }

  it('is off when nothing is set and on when both are', () => {
    assert.equal(loadConfig({}).hub, null)
    assert.deepEqual(loadConfig(hub).hub, {
      url: 'http://127.0.0.1:4100',
      token: 't',
    })
  })

  it('refuses half a setting and a bad address', () => {
    assert.throws(() => loadConfig({ HUB_URL: hub.HUB_URL }), /HUB_TOKEN/)
    assert.throws(() => loadConfig({ ...hub, HUB_URL: 'hub' }), /HUB_URL/)
  })
})
