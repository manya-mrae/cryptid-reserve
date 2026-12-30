import { Router } from 'express'
import { badRequest } from '../errors.js'

/**
 * The hub as the browser sees it. The browser never talks to the hub; these routes pass its answers on
 * (atlas, events, wilderness) and do the parts that need our own data: letting a creature out and
 * catching one. Any trouble with the hub is a 503 `hub_unavailable` (see hub/client.js) and never touches
 * the core routes.
 */
export function hubRoutes(ctx) {
  const router = Router()

  const { hub } = ctx
  const wild = async () => (await hub.request('GET', '/wilderness')).creatures

  router.get('/events', async (req, res) => {
    const query = new URLSearchParams()
    for (const key of ['since', 'limit']) {
      if (req.query[key] !== undefined) {
        if (!/^\d{1,9}$/.test(req.query[key])) {
          throw badRequest(`${key} must be a whole number.`)
        }
        query.set(key, req.query[key])
      }
    }
    res.json(await hub.request('GET', `/events?${query}`))
  })

  router.get('/wilderness', async (req, res) => {
    res.json({ creatures: await wild() })
  })

  return router
}
