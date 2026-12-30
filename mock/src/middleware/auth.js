import { unauthorized } from '../errors.js'
import jwt from 'jsonwebtoken'
import { findUserById } from '../users.js'

const COOKIE = 'session'
const MAX_AGE_S = 86400

function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) {
      return rest.join('=')
    }
  }
  return undefined
}

export function setSession(ctx, req, res, user) {
  // "g" is the token generation: only /__reset changes it, so earlier tokens stop working then.
  const token = jwt.sign({ sub: user.id, g: ctx.tokenGeneration }, ctx.config.jwtSecret, {
    expiresIn: MAX_AGE_S,
  })
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_S * 1000,
    secure: req.secure,
  })
}

export function clearSession(req, res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', path: '/', secure: req.secure })
}

/** Everything behind this middleware needs a logged-in user. It runs before the body parser. */
export function requireAuth(ctx) {
  return async (req, res, next) => {
    const token = readCookie(req, COOKIE)
    if (!token) {
      throw unauthorized()
    }
    let payload
    try {
      payload = jwt.verify(token, ctx.config.jwtSecret)
    } catch {
      throw unauthorized()
    }
    if (payload.g !== ctx.tokenGeneration) {
      throw unauthorized()
    }
    const user = await findUserById(ctx.db, payload.sub)
    if (!user) {
      throw unauthorized()
    }
    req.user = { id: user.id, username: user.username, reserveName: user.reserveName }
    next()
  }
}
