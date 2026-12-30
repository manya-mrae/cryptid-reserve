import { HttpError, notFound } from '../errors.js'

const body = (code, message) => ({ error: { code, message } })

/** Anything that reaches this point matched no route. */
export function notFoundHandler() {
  throw notFound()
}

export function errorHandler(ctx) {
  // Express recognises an error handler by its four parameters.
  return (err, req, res, next) => {
    if (err instanceof HttpError) {
      res.set(err.headers)
      return res.status(err.status).json(body(err.code, err.message))
    }
    // Errors from express.json(): broken JSON or a body that is too large.
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      return res.status(400).json(body('bad_request', 'The body is not valid JSON.'))
    }
    if (err.status === 415 || err.type === 'charset.unsupported') {
      return res.status(400).json(body('bad_request', 'Unsupported body.'))
    }
    const log = req.log ?? ctx.log
    log.error({ err }, 'Unhandled error')
    return res.status(500).json(body('internal_error', 'Something went wrong.'))
  }
}
