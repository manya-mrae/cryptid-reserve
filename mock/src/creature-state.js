import { findSpecies } from './catalog.js'
import { advance, rateFor } from './simulation/hunger.js'
import { applyRules } from './simulation/rules.js'
import { simulationWeather } from './simulation/weather.js'

/** The weather the simulation uses for the user's reserve. */
export async function reserveWeather(ctx, userId) {
  return simulationWeather(ctx, await ctx.db.collection('reserves').findOne({ userId }))
}

/**
 * Bring a creature up to date with the clock and the weather, and store the result. The write only
 * happens if nobody changed the creature since we read it; otherwise we read it again and redo the sum.
 */
export async function refreshCreature(ctx, creature, weather) {
  const creatures = ctx.db.collection('creatures')
  const species = findSpecies(creature.speciesId)
  const now = ctx.clock.now()
  const rate = applyRules(rateFor(species, weather), { creature, species, weather, now })
  const next = advance(creature, now, rate)
  if (next.updatedAt.getTime() === creature.updatedAt.getTime()) {
    return creature
  }
  const { matchedCount } = await creatures.updateOne(
    { id: creature.id, updatedAt: creature.updatedAt },
    { $set: next }
  )
  if (matchedCount === 1) {
    return { ...creature, ...next }
  }
  const current = await creatures.findOne({ id: creature.id })
  return current ? refreshCreature(ctx, current, weather) : creature
}
