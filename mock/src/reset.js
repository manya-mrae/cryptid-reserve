import { forgetWeather } from './simulation/weather.js'
import { seed } from './seed.js'

/** Put everything back as at the start: clock, database, sessions and the last known weather. */
export async function resetState(ctx, kind) {
  ctx.clock.reset()
  await seed(ctx.db, { kind, now: ctx.clock.now() })
  ctx.tokenGeneration++ // tokens issued before the reset stop working
  forgetWeather()
  ctx.coverage?.reset()
}
