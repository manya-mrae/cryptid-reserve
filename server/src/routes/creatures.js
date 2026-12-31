import { Router } from 'express'
import { refreshCreature, reserveWeather } from '../creature-state.js'
import { checkPlacement, checkSpecies, isOverCapacity } from '../creature-rules.js'
import { creatureView } from '../creature-view.js'
import { nextId } from '../db.js'
import { notFound, unprocessable } from '../errors.js'
import { afterFeeding, reportedHunger, START_HUNGER60 } from '../simulation/hunger.js'
import { checkName, parseBody, parseId } from '../validate.js'

export function creatureRoutes(ctx) {
  const router = Router()
  const { db } = ctx
  const creatures = db.collection('creatures')

  const view = (creature) => creatureView(creature, ctx.clock.now())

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

    await checkPlacement(db, {
      reserveId: req.user.id,
      speciesId,
      habitatId,
    })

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

    if (await isOverCapacity(db, habitatId)) {
      await creatures.deleteOne({ id: creature.id })
      throw unprocessable('habitat_full', 'The habitat is full.')
    }

    res.status(201).location(`/api/creatures/${creature.id}`).json(view(creature))
  })

  router.post('/creatures/:creatureId/feed', async (req, res) => {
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

  router.patch('/creatures/:creatureId', async (req, res) => {
    const { name } = parseBody(req, {
      optional: { name: 'string' },
      atLeastOne: true,
    })

    const creature = await ownCreature(req)

    checkName(name, 30)

    await creatures.updateOne({ id: creature.id }, { $set: { name } })

    res.json(view({ ...creature, name }))
  })

  router.delete('/creatures/:creatureId', async (req, res) => {
    const creature = await findOwn(req)

    await creatures.deleteOne({ id: creature.id })

    res.status(204).end()
  })

  return router
}
