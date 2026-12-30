import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

// A stand-in for SMHI in the tests of the weather service: a small HTTP server on a free port that answers with the
// recorded forecast, or with whatever the test tells it. The real SMHI is never called from a test.
export const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/smhi-snow1g-point.json', import.meta.url))
)

export const location = { lat: 56.9, lon: 14.8 }

/** Answers with the recorded forecast. */
export const serve = (res) =>
  res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(fixture))

/** Starts the double with `handler`, runs `run(url, hits)`, and stops it. `hits` lists the URLs it was asked for. */
export async function withDouble(handler, run) {
  const hits = []
  const server = createServer((req, res) => {
    hits.push(req.url)
    handler(req, res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    await run(`http://127.0.0.1:${server.address().port}`, hits)
  } finally {
    server.closeAllConnections() // also the ones a test left waiting
    server.close()
  }
}

/**
 * The ctx of a weather service that uses SMHI at `smhiUrl`, at noon on the day of the recorded forecast. SMHI gets
 * 200 ms to answer instead of five seconds, so that a test of the timeout is quick.
 */
export const ctxFor = (smhiUrl) => ({
  config: { weatherSource: 'smhi', smhiUrl, smhiTimeoutMs: 200 },
  log: { warn() {} },
  clock: { now: () => new Date('2026-10-10T12:00:00Z') },
})
