import { Router } from 'express'
import { refreshCreature, reserveWeather } from '../creature-state.js'
import { creatureView } from '../creature-view.js'
import { notFound } from '../errors.js'
import { parseId } from '../validate.js'
import { checkPlacement, checkSpecies, isOverCapacity } from '../creature-rules.js'
import { nextId } from '../db.js'
import { unprocessable } from '../errors.js'
import { START_HUNGER60 } from '../simulation/hunger.js'
import { checkName, parseBody } from '../validate.js'
import { afterFeeding, reportedHunger } from '../simulation/hunger.js'

// The creatures of the logged-in user: list, adopt, feed, rename, move and release. A creature that
// belongs to someone else is 404, the same as one that does not exist. Hunger is not stored as it is
// shown: it is brought up to date from the clock and the weather whenever a creature is read.
export function creatureRoutes(ctx) {
  const router = Router()

  const { db } = ctx
  const creatures = db.collection('creatures')

  const view = (creature) => creatureView(creature, ctx.clock.now())

  /** The creature from the URL, if it is yours. */
  async function findOwn(req) {
    const found = await creatures.findOne({
      id: parseId(req.params.creatureId),
      reserveId: req.user.id,
    })
    if (!found) {
      throw notFound('There is no such creature.')
    }
    return found
  }

  /** The same, brought up to date. */
  async function ownCreature(req) {
    return refreshCreature(ctx, await findOwn(req), await reserveWeather(ctx, req.user.id))
  }

  router.get('/creatures', async (req, res) => {
    const weather = await reserveWeather(ctx, req.user.id)
    const all = await creatures.find({ reserveId: req.user.id }).sort({ id: 1 }).toArray()
    const fresh = await Promise.all(all.map((creature) => refreshCreature(ctx, creature, weather)))
    res.json(fresh.map(view))
  })

  router.get('/creatures/:creatureId', async (req, res) => {
    res.json(view(await ownCreature(req)))
  })

  router.post('/creatures', async (req, res) => {
    const { name, speciesId, habitatId } = parseBody(req, {
      required: { name: 'string', speciesId: 'string', habitatId: 'integer' },
    })
    checkName(name, 30)
    checkSpecies(speciesId)
    await checkPlacement(db, { reserveId: req.user.id, speciesId, habitatId })
    const creature = {
      id: await nextId(db, 'creatures'),
      reserveId: req.user.id,
      name,
      speciesId,
      habitatId,
      hunger60: START_HUNGER60,
      careMinutes: 0,
      createdAt: ctx.clock.now(),
      updatedAt: ctx.clock.now(),
    }
    await creatures.insertOne(creature)
    // Two adoptions may have taken the last place at the same time: the one that sees too many undoes its write.
    if (await isOverCapacity(db, habitatId)) {
      await creatures.deleteOne({ id: creature.id })
      throw unprocessable('habitat_full', 'The habitat is full.')
    }
    res.status(201).location(`/api/creatures/${creature.id}`).json(view(creature))
  })

  router.patch('/creatures/:creatureId', async (req, res) => {
    const body = parseBody(req, {
      optional: { name: 'string', habitatId: 'integer' },
      atLeastOne: true,
    })
    const creature = await ownCreature(req)
    const changes = {}
    if ('name' in body) {
      checkName(body.name, 30)
      changes.name = body.name
    }
    if ('habitatId' in body && body.habitatId !== creature.habitatId) {
      await checkPlacement(db, {
        reserveId: req.user.id,
        speciesId: creature.speciesId,
        habitatId: body.habitatId,
      })
      changes.habitatId = body.habitatId
    }
    if (Object.keys(changes).length > 0) {
      await creatures.updateOne({ id: creature.id }, { $set: changes })
    }
    // Two moves may have taken the last place at the same time: the one that sees too many moves back.
    if ('habitatId' in changes && (await isOverCapacity(db, changes.habitatId))) {
      await creatures.updateOne({ id: creature.id }, { $set: { habitatId: creature.habitatId } })
      throw unprocessable('habitat_full', 'The habitat is full.')
    }
    res.json(view({ ...creature, ...changes }))
  })

  router.post('/creatures/:creatureId/feed', async (req, res) => {
    // The write only happens if the hunger is still what we read. If another request got in between, try again.
    for (let attempt = 0; attempt < 5; attempt++) {
      const creature = await ownCreature(req)
      if (reportedHunger(creature.hunger60) === 0) {
        throw unprocessable('not_hungry', 'The creature is not hungry.')
      }
      const hunger60 = afterFeeding(creature.hunger60)
      const { matchedCount } = await creatures.updateOne(
        { id: creature.id, hunger60: creature.hunger60 },
        { $set: { hunger60 } }
      )
      if (matchedCount === 1) {
        return res.json(view({ ...creature, hunger60 }))
      }
    }
    throw new Error('The creature kept changing while it was fed.')
  })

  router.delete('/creatures/:creatureId', async (req, res) => {
    const creature = await findOwn(req)
    await creatures.deleteOne({ id: creature.id })
    res.status(204).end()
  })

  return router
}
