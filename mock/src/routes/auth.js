import { Router } from 'express'
import bcrypt from 'bcrypt'
import { HttpError, unauthorized, unprocessable } from '../errors.js'
import { clearSession, setSession } from '../middleware/auth.js'
import { createReserve, randomLocation } from '../reserve.js'
import { createUser, findUser } from '../users.js'
import { checkName, lengthBetween, parseBody } from '../validate.js'

const usernameTaken = () => new HttpError(409, 'username_taken', 'That username is taken.')

// Compared against when the user does not exist, so a wrong username takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10)

const userView = (user) => ({ id: user.id, username: user.username, reserveName: user.reserveName })

/** Register, login and logout are public; /auth/me needs the cookie. */
export function publicAuthRoutes(ctx, jsonParser) {
  const router = Router()
  const { db } = ctx

  // Registration closed (REGISTRATION=closed in .env): answer 403 before anything else, and let the
  // route below see only the requests that may register.
  router.post('/auth/register', (req, res, next) => {
    if (!ctx.config.registrationOpen) {
      throw new HttpError(403, 'registration_closed', 'Registration is closed on this server.')
    }
    next()
  })

  router.post('/auth/register', jsonParser, async (req, res) => {
    const { username, password, reserveName } = parseBody(req, {
      required: { username: 'string', password: 'string', reserveName: 'string' },
    })
    if (!lengthBetween(username, 2, 30)) {
      throw unprocessable('invalid_username', 'The username must be 2 to 30 characters.')
    }
    if (!lengthBetween(password, 4, 100)) {
      throw unprocessable('invalid_password', 'The password must be 4 to 100 characters.')
    }
    checkName(reserveName, 40)
    let user
    try {
      user = await createUser(db, { username, password })
    } catch (error) {
      if (error.code === 11000) {
        throw usernameTaken()
      }
      throw error
    }
    await createReserve(db, { userId: user.id, name: reserveName, location: randomLocation() })
    setSession(ctx, req, res, user)
    res.status(201).json({ ...user, reserveName })
  })

  router.post('/auth/login', jsonParser, async (req, res) => {
    const { username, password } = parseBody(req, {
      required: { username: 'string', password: 'string' },
    })
    const user = await findUser(db, username)
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH)
    if (!user || !ok) {
      throw unauthorized('Wrong username or password.')
    }
    setSession(ctx, req, res, user)
    res.json(userView(user))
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
