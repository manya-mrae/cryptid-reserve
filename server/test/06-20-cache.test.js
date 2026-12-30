import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createWeatherService } from '../src/weather/service.js'
import { ctxFor, location, serve, withDouble } from './smhi-double.js'

describe('[06-20] weather service against a test double of SMHI', () => {
  it('fetches once per location (cache) and reports source smhi', async () => {
    await withDouble(
      (req, res) => serve(res),
      async (url, hits) => {
        const getWeather = createWeatherService(ctxFor(url))
        // Two requests at the same time, as from Overview: SMHI is still asked only once.
        const [first] = await Promise.all([getWeather(location), getWeather(location)])
        assert.equal(first.source, 'smhi')
        assert.equal(first.condition, 'rain')
        assert.equal(hits.length, 1)
        assert.match(hits[0], /lon\/14\.8\/lat\/56\.9\/data\.json$/)
        await getWeather({ lat: 60, lon: 15 })
        assert.equal(hits.length, 2)
      }
    )
  })

  it('gives a 503 error when SMHI fails, remembers it for a short time, then tries again', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
    let fail = true
    let calls = 0
    await withDouble(
      (req, res) => {
        calls++
        return fail ? res.writeHead(500).end() : serve(res)
      },
      async (url) => {
        const getWeather = createWeatherService(ctxFor(url))
        await assert.rejects(getWeather(location), { status: 503, code: 'weather_unavailable' })
        fail = false
        // Within the short memory of the failure SMHI is not asked again (no 5 s wait per request).
        await assert.rejects(getWeather(location), { status: 503 })
        assert.equal(calls, 1)
        t.mock.timers.tick(31_000)
        assert.equal((await getWeather(location)).source, 'smhi')
      }
    )
  })

  it('gives up after the timeout when SMHI never answers', async () => {
    await withDouble(
      () => {}, // never answers
      async (url) => {
        const getWeather = createWeatherService(ctxFor(url))
        // Without a timeout getWeather waits for ever; the test stops waiting after two seconds.
        const tooLong = new Promise((resolve, reject) =>
          setTimeout(
            reject,
            2000,
            new Error('still waiting after 2 s: does fetch get the timeout signal?')
          )
        )
        await assert.rejects(Promise.race([getWeather(location), tooLong]), {
          status: 503,
          code: 'weather_unavailable',
        })
      }
    )
  })
})
