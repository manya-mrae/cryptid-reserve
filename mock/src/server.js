import express from 'express'
import pinoHttp from 'pino-http'
import { devTools } from './dev.js'
import { errorHandler, notFoundHandler } from './middleware/errors.js'
import { apiRoutes } from './routes/index.js'

/**
 * What happens to a request, from the top:
 *   logging -> (course tools, see dev.js) -> the routes under /api (see routes/index.js) -> 404 -> errorHandler
 * Every error, whatever step threw it, ends in errorHandler, which writes the answer of the contract.
 */
export function createApp(ctx) {
  const app = express()
  app.disable('x-powered-by')
  // Behind a proxy on the same machine (Caddy in production), trust its X-Forwarded-Proto, so that
  // req.secure is true over https and the session cookie gets Secure. Only local addresses are trusted.
  app.set('trust proxy', ['loopback', 'uniquelocal'])
  app.use(pinoHttp({ logger: ctx.log, autoLogging: ctx.config.logLevel !== 'silent' }))

  const dev = devTools(ctx)
  app.use(dev.docs)
  app.use('/api', dev.api, apiRoutes(ctx))

  app.use(notFoundHandler)
  app.use(errorHandler(ctx))
  return app
}
