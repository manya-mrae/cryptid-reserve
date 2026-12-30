import { unauthorized } from '../errors.js'

const COOKIE = 'session'

export function setSession() {
  throw new Error('Not implemented yet [04-20]: set the session cookie')
}

export function clearSession(req, res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', path: '/', secure: req.secure })
}

/** Until 04-20 nobody can be logged in, so every request that reaches this middleware is stopped. */
export function requireAuth() {
  return () => {
    throw unauthorized()
  }
}
