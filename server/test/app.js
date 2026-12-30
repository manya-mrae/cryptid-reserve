import pino from 'pino'
import { createClock } from '../src/clock.js'
import { loadConfig } from '../src/config.js'
import { connectDb } from '../src/db.js'
import { resetState } from '../src/reset.js'
import { createApp } from '../src/server.js'
import { createWeatherService } from '../src/weather/service.js'
import { testDbUri } from './mongo-uri.js'

// Your server inside the test process, for tests of the routes: the same app as `npm run api`, in TEST_MODE (frozen
// clock, fixed weather), on a free port and a database of its own, so your own data is never touched.
const uri = testDbUri(`cryptid_app_tests_${process.pid}`)

/**
 * Start the app. Returns:
 *   api(method, path, body)  a request to /api, answers { status, body }; it sends the session cookie after login()
 *   login(username, password) log in, owner/owner unless told otherwise
 *   logout()                  log out, and forget the cookie as the browser does
 *   reset()                   empty the database: only the user owner and the reserve, no creatures; logs out
 *   stop()                    stop the app and remove its database
 * `hub` stands in for the connection to the hub (`ctx.hub`): an object with `request(method, path, body)`.
 * `env` adds variables, as if they were in .env (for example `{ REGISTRATION: 'closed' }`).
 */
export async function startApp({ hub, env = {} } = {}) {
  const config = loadConfig({ ...env, TEST_MODE: '1', MONGODB_URI: uri, LOG_LEVEL: 'silent' })
  const log = pino({ level: 'silent' })
  const { client, db } = await connectDb(config.mongodbUri, log)
  const clock = createClock({ frozen: true })
  const ctx = {
    config,
    db,
    log,
    clock,
    features: hub ? ['hub'] : [],
    hub,
    getWeather: createWeatherService({ config, log, clock }),
    tokenGeneration: 0,
  }
  const server = await new Promise((resolve) => {
    const s = createApp(ctx).listen(0, '127.0.0.1', () => resolve(s))
  })
  const base = `http://127.0.0.1:${server.address().port}/api`
  let cookie = null

  async function api(method, path, body) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    return { status: response.status, body: text ? JSON.parse(text) : null }
  }

  async function login(username = 'owner', password = 'owner') {
    cookie = null
    const response = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    if (response.status !== 200) {
      throw new Error(`Could not log in as ${username}: ${response.status}`)
    }
    cookie = response.headers.get('set-cookie').split(';')[0]
  }

  async function logout() {
    await api('POST', '/auth/logout')
    cookie = null
  }

  async function reset() {
    cookie = null
    await resetState(ctx, 'empty')
  }

  async function stop() {
    server.close()
    await db.dropDatabase()
    await client.close()
  }

  return { api, login, logout, reset, stop }
}
