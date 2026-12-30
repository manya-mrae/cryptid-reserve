import express, { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { creatureRoutes } from './creatures.js'
import { meRoutes, publicAuthRoutes } from './auth.js'
import { habitatRoutes, speciesRoutes } from './habitats.js'
import { hubRoutes } from './hub.js'
import { reserveRoutes } from './reserve.js'
import { systemRoutes } from './system.js'
import { weatherRoutes } from './weather.js'

/**
 * All the routes of the API, in the order a request meets them. `server.js` mounts them under /api.
 * The line with requireAuth is the border: what is above it is open to everyone, what is below needs a login.
 * A request that matches nothing falls out at the bottom and ends as 404 in `server.js`.
 */
export function apiRoutes(ctx) {
  const jsonParser = express.json()
  const api = Router()

  // Public: no login needed.
  api.use(systemRoutes(ctx)) //                  GET  /health, /info
  api.use(speciesRoutes()) //                    GET  /species
  api.use(publicAuthRoutes(ctx, jsonParser)) //  POST /auth/register, /auth/login, /auth/logout

  api.use(requireAuth(ctx)) //                   no cookie, no further: 401
  api.use(jsonParser) //                         after requireAuth on purpose: broken JSON without a login is 401, not 400

  // Protected: the cookie is valid and req.user is set.
  api.use(meRoutes()) //                         GET  /auth/me
  api.use(reserveRoutes(ctx)) //                 /reserve, /reserve/location
  api.use(habitatRoutes(ctx)) //                 /habitats, /habitats/{id}
  api.use(creatureRoutes(ctx)) //                /creatures, /creatures/{id}, /creatures/{id}/feed
  api.use(weatherRoutes(ctx)) //                 GET  /weather
  if (ctx.hub) {
    api.use(hubRoutes(ctx)) //                   /atlas, /events, /wilderness/..., /trophies (only with a hub connection)
  }

  return api
}
