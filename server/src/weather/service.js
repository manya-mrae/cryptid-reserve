import { weatherUnavailable } from '../errors.js'
import { fetchForecast, pickEntry, toWeather } from './smhi.js'

const CACHE_MS = 10 * 60_000
const FAILURE_MS = 30_000

export function createWeatherService(ctx) {
  const cache = new Map()

  async function forecast(location) {
    const key = `${location.lat},${location.lon}`
    const hit = cache.get(key)

    if (hit && Date.now() - hit.at < hit.ttl) {
      return hit.promise
    }

    const promise = fetchForecast(
      ctx.config.smhiUrl,
      location,
      AbortSignal.timeout(ctx.config.smhiTimeoutMs)
    )

    const entry = { at: Date.now(), ttl: CACHE_MS, promise }

    cache.set(key, entry)

    promise.catch(() => Object.assign(entry, { at: Date.now(), ttl: FAILURE_MS }))

    return promise
  }

  async function fromSmhi(location) {
    let series

    try {
      series = await forecast(location)
    } catch (error) {
      ctx.log.warn({ err: error.message }, 'SMHI failed')
      throw weatherUnavailable()
    }

    const entry = pickEntry(series, ctx.clock.now())
    const weather = entry && toWeather(entry)

    if (!weather) {
      throw weatherUnavailable()
    }

    return { ...weather, source: 'smhi' }
  }

  return async function getWeather(location) {
    if (ctx.config.weatherSource === 'smhi') {
      return { ...(await fromSmhi(location)), location }
    }

    const observedAt = ctx.clock.now().toISOString()

    return { ...ctx.config.fixedWeather, observedAt, source: 'mock', location }
  }
}
