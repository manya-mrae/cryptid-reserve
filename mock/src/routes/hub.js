import { Router } from 'express'
import { badRequest } from '../errors.js'
import { connectedReserve } from '../hub/ping.js'
import { parseId } from '../validate.js'
import { notFound } from '../errors.js'
import { strengthOf } from '../simulation/hunger.js'
import { parseBody } from '../validate.js'
import { creatureView } from '../creature-view.js'
import { checkPlacement, isOverCapacity } from '../creature-rules.js'
import { nextId } from '../db.js'
import { unprocessable } from '../errors.js'
import { START_HUNGER60 } from '../simulation/hunger.js'
import { checkName } from '../validate.js'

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

  // The hub says which reserve is ours. It is only "yours" to the user whose reserve the server pings.
  router.get('/atlas', async (req, res) => {
    const { reserveId, reserves } = await hub.request('GET', '/atlas')
    const connected = await connectedReserve(ctx.db)
    res.json({ reserveId: connected?.userId === req.user.id ? reserveId : null, reserves })
  })

  // The hub's leaderboard is the same for everyone, so one answer is kept for 30 seconds and shared by all
  // users and tabs. Only `reserveId` differs per user, with the same rule as GET /atlas.
  const LEADERBOARD_MS = 30_000
  let board = null

  function leaderboard() {
    if (board && Date.now() - board.at < LEADERBOARD_MS) {
      return board.promise
    }
    const promise = hub.request('GET', '/leaderboard')
    board = { at: Date.now(), promise }
    promise.catch(() => (board = null)) // a failure is not kept: the next call asks again
    return promise
  }

  router.get('/leaderboard', async (req, res) => {
    const { reserveId, ...rest } = await leaderboard()
    const connected = await connectedReserve(ctx.db)
    res.json({ reserveId: connected?.userId === req.user.id ? reserveId : null, ...rest })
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

  // The hub keeps one trophy per reserve and species; we keep our own copy so the list works when the hub is down.
  router.post('/wilderness/:wildId/spot', async (req, res) => {
    const wildId = parseId(req.params.wildId)
    const trophy = await hub.request('POST', `/wilderness/${wildId}/spot`, undefined, {
      retry: true,
    })
    const trophies = ctx.db.collection('trophies')
    const mine = { reserveId: req.user.id, speciesId: trophy.speciesId }
    if (!(await trophies.findOne(mine))) {
      await trophies.insertOne({ ...mine, near: trophy.near, at: new Date(trophy.at) })
    }
    res.json(trophy)
  })

  router.get('/trophies', async (req, res) => {
    const found = await ctx.db
      .collection('trophies')
      .find({ reserveId: req.user.id })
      .sort({ at: 1 })
      .toArray()
    res.json({
      trophies: found.map((t) => ({
        speciesId: t.speciesId,
        near: t.near,
        at: t.at.toISOString(),
      })),
    })
  })

  // Let one of your creatures out. The hub decides if there is room (at most 5 out at once); only when it
  // has said yes is the creature removed here, so a refusal leaves everything as it was.
  router.post('/wilderness', async (req, res) => {
    const { creatureId } = parseBody(req, { required: { creatureId: 'integer' } })
    const creatures = ctx.db.collection('creatures')
    const creature = await creatures.findOne({ id: creatureId, reserveId: req.user.id })
    if (!creature) {
      throw notFound('There is no such creature.')
    }
    const { wildId } = await hub.request('POST', '/wilderness', {
      name: creature.name,
      speciesId: creature.speciesId,
      strength: strengthOf(creature.careMinutes),
      bornAt: (creature.createdAt ?? creature.updatedAt).toISOString(),
    })
    await creatures.deleteOne({ id: creature.id })
    res.status(201).json({ wildId })
  })

  // Catch: our own adoption rules first (same 422 as POST /creatures), then the hub, then the new creature
  // with the strength and birth time the hub gives. If the habitat filled up in between, the creature is
  // lost: the hub has given it to us and no longer lists it, so a new try ends in 404.
  router.post('/wilderness/:wildId/catch', async (req, res) => {
    const wildId = parseId(req.params.wildId)
    const body = parseBody(req, {
      required: { habitatId: 'integer' },
      optional: { name: 'string' },
    })
    const target = (await wild()).find((c) => c.id === wildId)
    if (!target) {
      throw notFound('No such creature in the wilderness.')
    }
    if (!target.catchable) {
      throw unprocessable('not_catchable', 'This creature cannot be caught, only spotted.')
    }
    const name = body.name ?? target.name
    checkName(name, 30)
    await checkPlacement(ctx.db, {
      reserveId: req.user.id,
      speciesId: target.speciesId,
      habitatId: body.habitatId,
    })

    const caught = await hub.request('POST', `/wilderness/${wildId}/catch`, undefined, {
      retry: true,
    })
    const creature = {
      id: await nextId(ctx.db, 'creatures'),
      reserveId: req.user.id,
      name,
      speciesId: caught.speciesId,
      habitatId: body.habitatId,
      hunger60: START_HUNGER60,
      careMinutes: caught.strength * 60,
      createdAt: new Date(caught.bornAt),
      updatedAt: ctx.clock.now(),
    }
    const creatures = ctx.db.collection('creatures')
    await creatures.insertOne(creature)
    if (await isOverCapacity(ctx.db, body.habitatId)) {
      await creatures.deleteOne({ id: creature.id })
      throw unprocessable('habitat_full', 'The habitat is full.')
    }
    res
      .status(201)
      .location(`/api/creatures/${creature.id}`)
      .json(creatureView(creature, ctx.clock.now()))
  })

  return router
}
