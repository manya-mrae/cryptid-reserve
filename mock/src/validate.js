import { badRequest, notFound, unprocessable } from './errors.js'

const checks = {
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  integer: (v) => Number.isInteger(v),
  boolean: (v) => typeof v === 'boolean',
}

/**
 * Check the shape of a JSON body: it must be an object, contain every required field, no unknown
 * field, and every field of the right type. Throws 400. Value rules (lengths, ranges) are not
 * checked here, they are 422 and belong to the route.
 */
export function parseBody(req, { required = {}, optional = {}, atLeastOne = false } = {}) {
  const body = req.body
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('The body must be a JSON object.')
  }
  const types = { ...required, ...optional }
  for (const key of Object.keys(body)) {
    if (!(key in types)) {
      throw badRequest(`Unknown field "${key}".`)
    }
  }
  for (const key of Object.keys(required)) {
    if (!(key in body)) {
      throw badRequest(`Missing field "${key}".`)
    }
  }
  for (const [key, value] of Object.entries(body)) {
    if (!checks[types[key]](value)) {
      throw badRequest(`Field "${key}" must be of type ${types[key]}.`)
    }
  }
  if (atLeastOne && Object.keys(body).length === 0) {
    throw badRequest('The body must contain at least one field.')
  }
  return body
}

/** A path id that is not a positive integer is 404, never 400. */
export function parseId(value) {
  if (!/^[1-9]\d{0,14}$/.test(value)) {
    throw notFound()
  }
  return Number(value)
}

export const lengthBetween = (value, min, max) => value.length >= min && value.length <= max

/** A name of a creature, habitat or reserve: 2 to `max` characters, otherwise 422 invalid_name. */
export function checkName(name, max) {
  if (!lengthBetween(name, 2, max)) {
    throw unprocessable('invalid_name', `The name must be 2 to ${max} characters.`)
  }
}
