import { Router } from 'express'
import { findHabitatType, species } from '../catalog.js'
import { notFound } from '../errors.js'
import { parseId } from '../validate.js'
import { checkName, parseBody } from '../validate.js'

export function speciesRoutes() {
  const router = Router()
  router.get('/species', (req, res) => res.json(species))
  return router
}

// The three habitats of the user's reserve, with their room left. They are made at registration and fixed.
export function habitatRoutes(ctx) {
  const router = Router()
  const { db } = ctx

  async function view(habitat) {
    const type = findHabitatType(habitat.type)
    return {
      id: habitat.id,
      name: habitat.name,
      type: habitat.type,
      description: type.description,
      capacity: type.capacity,
      creatureCount: await db.collection('creatures').countDocuments({ habitatId: habitat.id }),
    }
  }

  async function ownHabitat(req) {
    const habitat = await db
      .collection('habitats')
      .findOne({ id: parseId(req.params.habitatId), reserveId: req.user.id })
    if (!habitat) {
      throw notFound('There is no such habitat.')
    }
    return habitat
  }

  router.get('/habitats', async (req, res) => {
    const habitats = await db
      .collection('habitats')
      .find({ reserveId: req.user.id })
      .sort({ id: 1 })
      .toArray()
    res.json(await Promise.all(habitats.map(view)))
  })

  router.get('/habitats/:habitatId', async (req, res) => {
    res.json(await view(await ownHabitat(req)))
  })

  // Optional feature "habitat-rename": without it the route does not exist (404).
  if (ctx.features.includes('habitat-rename')) {
    router.patch('/habitats/:habitatId', async (req, res) => {
      const { name } = parseBody(req, { optional: { name: 'string' }, atLeastOne: true })
      const habitat = await ownHabitat(req)
      checkName(name, 40)
      await db.collection('habitats').updateOne({ id: habitat.id }, { $set: { name } })
      res.json(await view({ ...habitat, name }))
    })
  }
  return router
}
