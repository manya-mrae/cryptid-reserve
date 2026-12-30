import { HttpError, hubUnavailable } from '../errors.js'

const TIMEOUT_MS = 4000
const RETRIES = 2

/**
 * The server's connection to the hub: one function, `request(method, path, body)`, that gives back the
 * parsed answer. Like the weather service it never lets a hub failure through as anything but a 503
 * `hub_unavailable`: timeouts, network errors, 5xx answers and a refused token all end up there (and in
 * the log). An answer that is the hub's business (404, 409, 422) is passed on with its own code, so that the
 * client can show "already caught" and not "the hub is down".
 * Reads, spotting (a second spot only answers `new: false`) and the idempotent catch are tried again
 * (`retry: true`); letting a creature out is not, because a
 * second try after a lost answer could let it out twice.
 */
export function createHubClient({ hub, log, fetchFn = fetch }) {
  async function attempt(method, path, body) {
    const response = await fetchFn(`${hub.url}/hub/v1${path}`, {
      method,
      headers: { Authorization: `Bearer ${hub.token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const text = await response.text()
    const data = text ? JSON.parse(text) : null
    return { status: response.status, data }
  }

  async function request(method, path, body, { retry = method === 'GET' } = {}) {
    let failure
    for (let i = 0; i <= (retry ? RETRIES : 0); i++) {
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, 200 * i))
      }
      try {
        const { status, data } = await attempt(method, path, body)
        if (status < 300) {
          return data
        }
        if ([404, 409, 422].includes(status)) {
          throw new HttpError(
            status,
            data?.error?.code ?? 'hub_error',
            data?.error?.message ?? 'The hub refused.'
          )
        }
        failure = `status ${status}`
      } catch (error) {
        if (error instanceof HttpError) {
          throw error
        }
        failure = error.message
      }
    }
    log.warn({ err: failure, path }, 'The hub failed')
    throw hubUnavailable()
  }

  return {
    request,
    ping: (state) => request('PUT', '/reserve', state, { retry: true }),
  }
}
