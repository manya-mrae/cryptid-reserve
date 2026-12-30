import { Router } from 'express'

// The user's reserve: name and location. The location is rounded to 0.1° and must be inside Sweden.
export function reserveRoutes(ctx) {
  const router = Router()
  const reserves = ctx.db.collection('reserves')
  const view = ({ name, location }) => ({ name, location })

  router.get('/reserve', async (req, res) => {
    res.json(view(await reserves.findOne({ userId: req.user.id })))
  })

  return router
}
