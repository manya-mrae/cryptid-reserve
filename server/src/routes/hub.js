import { Router } from 'express'
import { badRequest } from '../errors.js'
import { connectedReserve } from '../hub/ping.js'

export function hubRoutes(ctx) {
  const router = Router()

  const { hub } = ctx
  const wild = async () => (await hub.request('GET', '/wilderness')).creatures

  router.get('/atlas', async (req, res) => {
    const { reserveId, reserves } = await hub.request('GET', '/atlas')
    const connected = await connectedReserve(ctx.db)

    res.json({
      reserveId: connected?.userId === req.user.id ? reserveId : null,
      reserves,
    })
  })

  const LEADERBOARD_MS = 30_000
  let board = null

  function leaderboard() {
    if (board && Date.now() - board.at < LEADERBOARD_MS) {
      return board.promise
    }

    const promise = hub.request('GET', '/leaderboard')
    board = { at: Date.now(), promise }

    promise.catch(() => (board = null))

    return promise
  }

  router.get('/leaderboard', async (req, res) => {
    const { reserveId, ...rest } = await leaderboard()
    const connected = await connectedReserve(ctx.db)

    res.json({
      reserveId: connected?.userId === req.user.id ? reserveId : null,
      ...rest,
    })
  })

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
