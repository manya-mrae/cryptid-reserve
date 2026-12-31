import { findSpecies } from '../catalog.js'
import { simulationWeather } from '../simulation/weather.js'
import {
  advance,
  ageDaysOf,
  moodOf,
  rateFor,
  reportedHunger,
  strengthOf,
} from '../simulation/hunger.js'
import { applyRules } from '../simulation/rules.js'

const EVERY_MS = 2 * 60_000

/**
 * The reserve that this server shows in the hub: the first user's. A server has one key to the hub and so one
 * place on its map; the other users are local accounts that the hub never hears of.
 */
export const connectedReserve = (db) =>
  db.collection('reserves').find().sort({ userId: 1 }).limit(1).next()

/**
 * What the hub is told about this server: the reserve's name and place, its creatures (brought up to date
 * but not stored) and the weather (the last known one if the source fails). The hub keeps only the latest ping.
 */

export async function pingState(ctx) {
  const reserve = await connectedReserve(ctx.db)

  if (!reserve) {
    return null
  }

  const weather = await simulationWeather(ctx, reserve)

  const found = await ctx.db
    .collection('creatures')
    .find({ reserveId: reserve.userId })
    .sort({ id: 1 })
    .limit(50)
    .toArray()

  const now = ctx.clock.now()

  return {
    name: reserve.name,
    location: reserve.location,

    creatures: found.map((creature) => {
      const species = findSpecies(creature.speciesId)
      const rate = applyRules(rateFor(species, weather), {
        creature,
        species,
        weather,
        now,
      })

      const current = { ...creature, ...advance(creature, now, rate) }

      return {
        name: current.name,
        speciesId: current.speciesId,
        strength: strengthOf(current.careMinutes),
        mood: moodOf(reportedHunger(current.hunger60)),
        ageDays: ageDaysOf(current.createdAt ?? current.updatedAt, now),
      }
    }),

    weather: {
      condition: weather.condition,
      temperatureC: weather.temperatureC,
      windMs: weather.windMs,
    },
  }
}

/**
 * The server's one background job: ping the hub now and every two minutes. A failed ping is logged and
 * tried again at the next tick; nothing else in the server depends on it.
 */
export function startPinging(ctx) {
  async function ping() {
    try {
      const state = await pingState(ctx)
      if (state) {
        await ctx.hub.ping(state)
      }
    } catch (error) {
      ctx.log.warn({ err: error.message }, 'Ping to the hub failed, trying again later')
    }
  }
  ping()
  const timer = setInterval(ping, EVERY_MS)
  timer.unref()
  return { ping, stop: () => clearInterval(timer) }
}
