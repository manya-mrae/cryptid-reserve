// The last weather that was fetched. If the source fails, the simulation uses it instead of failing
// (see "Weather used" in SIMULATION.md). One value is enough for this server.
let lastKnown = null

export const rememberWeather = (weather) => {
  lastKnown = weather
}
export const forgetWeather = () => {
  lastKnown = null
}

/** The weather the simulation uses for a reserve: never an error. */
export async function simulationWeather(ctx, reserve) {
  try {
    lastKnown = await ctx.getWeather(reserve.location)
  } catch {
    // keep the last known weather
  }
  return lastKnown ?? ctx.config.fixedWeather
}
