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
export async function pingState() {
  throw new Error('Not implemented yet [06-30]: collect what the hub should be told')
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
