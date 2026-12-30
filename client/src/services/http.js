import { API_BASE, REQUEST_TIMEOUT_MS } from '../config.js'

/** An error answer from the server (the contract's Error schema) or a network failure (status 0). */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const unauthorizedHandlers = new Set()

/** Called when any request answers 401 (the session ended). Returns a function that removes the handler. */
export function onUnauthorized(handler) {
  unauthorizedHandlers.add(handler)
  return () => unauthorizedHandlers.delete(handler)
}

/** A first, simple version: JSON in and out. Issue 02-40 makes it robust (network errors, timeout, empty bodies). */
export async function request(method, path, body, { fetchFn = fetch } = {}) {
  const init = {
    method,
    credentials: 'include',
    headers: { 'X-Client': 'web' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  }

  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }

  let response

  try {
    response = await fetchFn(`${API_BASE}${path}`, init)
  } catch {
    throw new ApiError(0, 'network', 'Could not reach the server.')
  }

  if (response.status === 204) {
    return null
  }

  const data = await response.json().catch(() => null)

  if (response.ok) {
    return data
  }

  const error = new ApiError(
    response.status,
    data?.error?.code ?? 'unknown',
    data?.error?.message ?? `The server answered ${response.status}.`
  )

  if (response.status === 401 && path !== '/auth/login') {
    unauthorizedHandlers.forEach((handler) => handler(error))
  }

  throw error
}

export const get = (path) => request('GET', path)
export const post = (path, body) => request('POST', path, body)
export const patch = (path, body) => request('PATCH', path, body)
export const put = (path, body) => request('PUT', path, body)
export const del = (path) => request('DELETE', path)
