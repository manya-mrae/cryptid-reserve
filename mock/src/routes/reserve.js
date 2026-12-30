import { Router } from 'express'
import { unprocessable } from '../errors.js'
import { inBounds, round1 } from '../reserve.js'
import { checkName, parseBody } from '../validate.js'

// The user's reserve: name and location. The location is rounded to 0.1° and must be inside Sweden.
export function reserveRoutes(ctx) {
  const router = Router()
  const reserves = ctx.db.collection('reserves')
  const view = ({ name, location }) => ({ name, location })

  router.get('/reserve', async (req, res) => {
    res.json(view(await reserves.findOne({ userId: req.user.id })))
  })

  router.patch('/reserve', async (req, res) => {
    const { name } = parseBody(req, { optional: { name: 'string' }, atLeastOne: true })
    checkName(name, 40)
    await reserves.updateOne({ userId: req.user.id }, { $set: { name } })
    res.json(view(await reserves.findOne({ userId: req.user.id })))
  })

  // Optional feature "relocate": without it the route does not exist (404).
  if (ctx.features.includes('relocate')) {
    router.put('/reserve/location', async (req, res) => {
      const body = parseBody(req, { required: { lat: 'number', lon: 'number' } })
      const location = { lat: round1(body.lat), lon: round1(body.lon) }
      if (!inBounds(location)) {
        throw unprocessable('outside_bounds', 'The location is outside Sweden.')
      }
      await reserves.updateOne({ userId: req.user.id }, { $set: { location } })
      res.json(location)
    })
  }

  return router
}
