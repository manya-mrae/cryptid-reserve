import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { describe, it } from 'node:test'
import { conditionOf, pickEntry, toWeather } from '../src/weather/smhi.js'
import { createWeatherService } from '../src/weather/service.js'
import { ctxFor, fixture, location, serve, withDouble } from './smhi-double.js'

describe('[06-10] SMHI mapping', () => {
  it('maps every symbol code 1-27 and nothing else', () => {
    const expected = { clear: 4, overcast: 2, mist: 1, rain: 7 + 7, snow: 6 }
    const counts = {}
    for (let code = 1; code <= 27; code++) {
      const c = conditionOf(code)
      assert.ok(c, `code ${code}`)
      counts[c] = (counts[c] ?? 0) + 1
    }
    assert.deepEqual(counts, expected)
    assert.equal(conditionOf(0), null)
    assert.equal(conditionOf(28), null)
  })

  it('picks the first entry at or after now', () => {
    const at = (iso) => pickEntry(fixture.timeSeries, new Date(iso))?.time
    assert.equal(at('2026-10-10T12:00:00Z'), '2026-10-10T12:00:00Z')
    assert.equal(at('2026-10-10T12:01:00Z'), '2026-10-10T13:00:00Z')
    assert.equal(at('2026-10-11T00:00:00Z'), undefined)
  })

  it('turns an entry into our format, and 9999 into null', () => {
    const entry = fixture.timeSeries[2]
    assert.deepEqual(toWeather(entry), {
      condition: 'rain',
      temperatureC: 11.8,
      windMs: 5.1,
      observedAt: '2026-10-10T12:00:00Z',
    })
    const missing = { ...entry, data: { ...entry.data, air_temperature: 9999 } }
    assert.equal(toWeather(missing), null)
  })
})

describe('[06-10] weather service against a test double of SMHI', () => {
  it('asks SMHI for the location and answers in our format', async () => {
    await withDouble(
      (req, res) => serve(res),
      async (url, hits) => {
        const weather = await createWeatherService(ctxFor(url))(location)
        assert.equal(hits.length, 1)
        assert.match(
          hits[0],
          /\/api\/category\/snow1g\/version\/1\/geotype\/point\/lon\/14\.8\/lat\/56\.9\/data\.json$/
        )
        assert.deepEqual(weather, {
          condition: 'rain',
          temperatureC: 11.8,
          windMs: 5.1,
          observedAt: '2026-10-10T12:00:00Z',
          source: 'smhi',
          location,
        })
      }
    )
  })

  it('gives 503 weather_unavailable when SMHI answers with an error', async () => {
    await withDouble(
      (req, res) => res.writeHead(500).end(),
      async (url) => {
        const getWeather = createWeatherService(ctxFor(url))
        await assert.rejects(getWeather(location), { status: 503, code: 'weather_unavailable' })
      }
    )
  })

  it('gives 503 weather_unavailable when SMHI cannot be reached', async () => {
    const closed = createServer()
    await new Promise((resolve) => closed.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${closed.address().port}`
    await new Promise((resolve) => closed.close(resolve))
    const getWeather = createWeatherService(ctxFor(url))
    await assert.rejects(getWeather(location), { status: 503, code: 'weather_unavailable' })
  })
})
