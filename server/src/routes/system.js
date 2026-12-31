import { Router } from 'express'
import { isDbUp } from '../db.js'

// /health tells whether the server can work.
// /info tells the client what the server can do.
export function systemRoutes(ctx) {
  const router = Router()

  router.get('/health', async (req, res) => {
    if (!(await isDbUp(ctx.db))) {
      return res.status(503).json({
        error: {
          code: 'unavailable',
          message: 'Database is down.',
        },
      })
    }

    res.json({
      status: 'ok',
      version: ctx.config.version,
    })
  })

  router.get('/info', (req, res) => {
    res.json({
      version: ctx.config.version,
      storage: 'database',
      testMode: ctx.config.hooksOpen,
      features: ctx.features,
    })
  })

  return router
}
