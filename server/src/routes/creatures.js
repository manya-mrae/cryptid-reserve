import { Router } from 'express'

// The creatures of the logged-in user: list, adopt, feed, rename, move and release. A creature that
// belongs to someone else is 404, the same as one that does not exist. Hunger is not stored as it is
// shown: it is brought up to date from the clock and the weather whenever a creature is read.
export function creatureRoutes(ctx) {
  const router = Router()

  return router
}
