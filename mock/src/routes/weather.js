import { Router } from 'express'

// The weather at the logged-in user's reserve. A failing source is a 503, which the client shows calmly.
export function weatherRoutes(ctx) {
  const router = Router()
  router.get('/weather', async (req, res) => {
    const reserve = await ctx.db.collection('reserves').findOne({ userId: req.user.id })
    res.json(await ctx.getWeather(reserve.location))
  })
  return router
}
