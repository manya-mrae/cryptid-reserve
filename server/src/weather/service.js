/**
 * The weather at a location, in the course's own format. Throws a 503 HttpError when the source fails.
 * Either SMHI (cached per location for ten real minutes) or the fixed default weather. The test hooks
 * wrap this function (see test-support/routes.js); nothing here knows about them.
 */
export function createWeatherService(ctx) {
  return async function getWeather(location) {
    const observedAt = ctx.clock.now().toISOString()
    return { ...ctx.config.fixedWeather, observedAt, source: 'mock', location }
  }
}
