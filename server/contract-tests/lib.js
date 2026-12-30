import { readFileSync } from 'node:fs'
import Ajv from 'ajv'
import { parse } from 'yaml'

export const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:3000'

const contract = (file) => new URL(`../contract/${file}`, import.meta.url)
const openapi = parse(readFileSync(contract('openapi.yaml'), 'utf8'))
/** Every operation in openapi.yaml as { method, path, isPublic }. Public means `security: []`; the rest needs a login. */
export function operations() {
  const found = []
  for (const [path, item] of Object.entries(openapi.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      if (item[method]) {
        found.push({
          method: method.toUpperCase(),
          path,
          isPublic: item[method].security?.length === 0,
        })
      }
    }
  }
  return found
}

export const catalog = JSON.parse(readFileSync(contract('catalog.json'), 'utf8'))

const ajv = new Ajv({ strict: false, allErrors: true })
ajv.addFormat('password', true)
ajv.addFormat('date-time', (s) => !Number.isNaN(Date.parse(s)))
const validators = new Map()

/** Return the schema errors of `data` against components.schemas[name] of openapi.yaml (empty if valid). */
export function schemaErrors(name, data) {
  if (!validators.has(name)) {
    validators.set(
      name,
      ajv.compile({ $ref: `#/components/schemas/${name}`, components: openapi.components })
    )
  }
  const validate = validators.get(name)
  return validate(data) ? [] : validate.errors.map((e) => `${e.instancePath || '/'} ${e.message}`)
}

/** An HTTP client with a cookie jar, so that a test can be "logged in". */
export class Client {
  cookie = null

  async request(method, path, body, { raw } = {}) {
    const headers = {}
    if (this.cookie) {
      headers.cookie = `session=${this.cookie}`
    }
    let payload
    if (raw !== undefined) {
      payload = raw
      headers['content-type'] = 'application/json'
    } else if (body !== undefined) {
      payload = JSON.stringify(body)
      headers['content-type'] = 'application/json'
    }
    const res = await fetch(`${BASE}/api${path}`, { method, headers, body: payload })
    const setCookie = res.headers.getSetCookie().find((c) => c.startsWith('session='))
    if (setCookie) {
      const value = setCookie.slice('session='.length).split(';')[0]
      this.cookie = /Max-Age=0/i.test(setCookie) || value === '' ? null : value
    }
    const text = await res.text()
    let json
    try {
      json = text ? JSON.parse(text) : undefined
    } catch {
      json = undefined
    }
    return { status: res.status, body: json, text, headers: res.headers, setCookie }
  }

  get = (path) => this.request('GET', path)
  post = (path, body) => this.request('POST', path, body)
  patch = (path, body) => this.request('PATCH', path, body)
  put = (path, body) => this.request('PUT', path, body)
  delete = (path) => this.request('DELETE', path)

  async login(username = 'owner', password = 'owner') {
    const res = await this.post('/auth/login', { username, password })
    if (res.status !== 200) {
      throw new Error(`login failed: ${res.status} ${res.text}`)
    }
    return res
  }
}

/** Start every test file from the seed state. */
export async function reset(seed) {
  const res = await new Client().post('/__reset', seed ? { seed } : undefined)
  if (res.status !== 204) {
    throw new Error(`/__reset answered ${res.status}. Is the server started with TEST_MODE=1?`)
  }
}

export async function loggedIn() {
  const client = new Client()
  await client.login()
  return client
}

export async function features() {
  const res = await new Client().get('/info')
  return res.body.features ?? []
}

/** Assert helper: status and (for errors) the error code. */
export function errorOf(res) {
  return res.body?.error?.code
}

let counter = 0
export const uniqueName = (prefix = 'user') => `${prefix}${Date.now().toString(36)}${counter++}`

/** Move the simulation clock forward (test hook). */
export async function advance(minutes) {
  const res = await new Client().post('/__time', { advanceMinutes: minutes })
  if (res.status !== 200) throw new Error(`/__time gave ${res.status}`)
}

/** Fix the weather (test hook). */
export async function setWeather(condition, temperatureC, windMs = 2) {
  const res = await new Client().post('/__weather', { condition, temperatureC, windMs })
  if (res.status !== 204) throw new Error(`/__weather gave ${res.status}`)
}

/** Adopt a creature in the seed reserve. Habitats: 1 bog, 2 lake, 3 forest. */
export async function adopt(client, speciesId, habitatId, name = uniqueName('C').slice(0, 30)) {
  const res = await client.post('/creatures', { name, speciesId, habitatId })
  if (res.status !== 201) throw new Error(`adopt gave ${res.status}: ${JSON.stringify(res.body)}`)
  return res.body
}
