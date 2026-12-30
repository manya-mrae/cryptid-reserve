import { Router } from 'express'
import { badRequest, unprocessable, weatherUnavailable } from '../errors.js'
import { resetState } from '../reset.js'
import { rememberWeather } from '../simulation/weather.js'

const CONDITIONS = ['clear', 'overcast', 'mist', 'rain', 'snow']

/** The helpers of test-support.yaml. Mounted only when the server runs with TEST_MODE=1 (or as the mock). */
export function testSupportRoutes(ctx, jsonParser) {
  const router = Router()

  // The weather hook (/__weather) sits in front of the real weather service: either a fixed weather
  // or "unavailable". The service itself knows nothing about the hooks.
  let fixedWeather = null
  let unavailable = false
  const realGetWeather = ctx.getWeather
  ctx.getWeather = async (location) => {
    if (unavailable) {
      throw weatherUnavailable()
    }
    if (fixedWeather) {
      const observedAt = ctx.clock.now().toISOString()
      return { ...fixedWeather, observedAt, source: 'test', location }
    }
    return realGetWeather(location)
  }

  router.post('/__reset', jsonParser, async (req, res) => {
    const body = req.body ?? {}
    const kind = body.seed ?? 'empty'
    if (typeof body !== 'object' || Array.isArray(body) || !['empty', 'demo'].includes(kind)) {
      throw badRequest('Send nothing or {"seed": "empty" | "demo"}.')
    }
    await resetState(ctx, kind)
    fixedWeather = null
    unavailable = false
    res.status(204).end()
  })

  router.post('/__time', jsonParser, (req, res) => {
    const body = req.body
    const keys = body && typeof body === 'object' ? Object.keys(body) : []
    if (keys.length !== 1 || !['advanceMinutes', 'now'].includes(keys[0])) {
      throw badRequest('Send exactly one of advanceMinutes and now.')
    }
    if (keys[0] === 'advanceMinutes') {
      if (!Number.isInteger(body.advanceMinutes)) {
        throw badRequest('advanceMinutes must be an integer.')
      }
      if (body.advanceMinutes < 1) {
        throw unprocessable('bad_time', 'advanceMinutes must be 1 or more.')
      }
      ctx.clock.advanceMinutes(body.advanceMinutes)
    } else {
      const date = new Date(body.now)
      if (typeof body.now !== 'string' || Number.isNaN(date.getTime())) {
        throw badRequest('now must be a date-time string.')
      }
      if (date < ctx.clock.now()) {
        throw unprocessable('bad_time', 'The clock cannot go backwards.')
      }
      ctx.clock.set(date)
    }
    res.json({ now: ctx.clock.now().toISOString() })
  })

  router.post('/__weather', jsonParser, (req, res) => {
    const body = req.body
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw badRequest('The body must be a JSON object.')
    }
    const keys = Object.keys(body).sort().join(',')
    if (keys === 'unavailable' && typeof body.unavailable === 'boolean') {
      unavailable = body.unavailable
    } else if (
      keys === 'condition,temperatureC,windMs' &&
      CONDITIONS.includes(body.condition) &&
      Number.isFinite(body.temperatureC) &&
      Number.isFinite(body.windMs)
    ) {
      const { condition, temperatureC, windMs } = body
      fixedWeather = { condition, temperatureC, windMs }
      unavailable = false
      rememberWeather({ ...fixedWeather }) // the simulation falls back on it if the weather later fails
    } else {
      throw badRequest('Send {condition, temperatureC, windMs} or {unavailable}.')
    }
    res.status(204).end()
  })

  return router
}
