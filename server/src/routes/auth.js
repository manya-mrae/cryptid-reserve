import { Router } from 'express'
import { clearSession } from '../middleware/auth.js'

const userView = (user) => ({ id: user.id, username: user.username, reserveName: user.reserveName })

/** Register, login and logout are public; /auth/me needs the cookie. */
export function publicAuthRoutes(ctx, jsonParser) {
  const router = Router()

  router.post('/auth/login', jsonParser, () => {
    throw new Error('Not implemented yet [04-20]: log in the user')
  })

  router.post('/auth/logout', (req, res) => {
    clearSession(req, res)
    res.status(204).end()
  })

  return router
}

export function meRoutes() {
  const router = Router()
  router.get('/auth/me', async (req, res) => {
    res.json(userView(req.user))
  })
  return router
}
