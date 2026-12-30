// Which operations of the contract have been called since the server started (or since /__reset).
// Mock and test aid only, outside the contract: the client's API page shows it as "used" or "not yet".
// Only requests from the web client count (header `X-Client: web`), so Swagger, Bruno and curl do not fill it in.

// `/creatures/:creatureId` and `/creatures/{id}` are the same shape; the contract's spelling is reported.
const shape = (path) => path.replace(/\{[^}]+\}|:[A-Za-z0-9_]+/g, '{}')

export function createCoverage(contractPaths = []) {
  const spelling = new Map(contractPaths.map((path) => [shape(path), path]))
  let counts = new Map()
  let since = new Date()

  return {
    /** Count a request once it has been answered, under the route that handled it. */
    middleware(req, res, next) {
      if (req.get?.('x-client') !== 'web') {
        return next()
      }
      res.on('finish', () => {
        const route = req.route?.path
        if (typeof route !== 'string' || route.startsWith('/__')) {
          return
        }
        const path = spelling.get(shape(route)) ?? (spelling.size === 0 ? route : null)
        if (!path) {
          return // not an operation of the contract (for example /openapi.json)
        }
        const key = `${req.method} ${path}`
        counts.set(key, (counts.get(key) ?? 0) + 1)
      })
      next()
    },
    snapshot() {
      const operations = [...counts].map(([key, count]) => {
        const [method, path] = key.split(' ')
        return { method, path, count }
      })
      return { since: since.toISOString(), operations }
    },
    reset() {
      counts = new Map()
      since = new Date()
    },
  }
}
