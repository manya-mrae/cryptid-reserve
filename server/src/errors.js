// An error that becomes the contract's error answer: { error: { code, message } } with this status.
// Throw one anywhere in a route; middleware/errors.js turns it into the response.
export class HttpError extends Error {
  constructor(status, code, message, headers = {}) {
    super(message)
    this.headers = headers
    this.status = status
    this.code = code
  }
}

export const badRequest = (message) => new HttpError(400, 'bad_request', message)
export const unauthorized = (message = 'You are not logged in.') =>
  new HttpError(401, 'unauthorized', message)
export const notFound = (message = 'Not found.') => new HttpError(404, 'not_found', message)
export const unprocessable = (code, message) => new HttpError(422, code, message)
export const weatherUnavailable = () =>
  new HttpError(503, 'weather_unavailable', 'The weather source is unavailable.', {
    'Retry-After': '30',
  })
export const hubUnavailable = () =>
  new HttpError(503, 'hub_unavailable', 'The hub is unavailable.', { 'Retry-After': '30' })
