// The course's own tools. None of this is part of the API in the contract, so it lives here and not in server.js.
//
//   test hooks   /api/__reset, /__time, /__weather. Only with TEST_MODE=1 (or as the mock). The contract tests use them
//                to start from a known state, move the clock and fix the weather. Otherwise every /api/__... is 404.
//   mock extras  Only with MOCK_MODE=1: the API as a web page (/docs), the contract as files (/api/openapi.yaml),
//                MOCK_DELAY and MOCK_FAIL. The mock is the finished server started in this mode, so it and the
//                reference cannot drift apart.
//   coverage     /api/__coverage, which calls the client has made. Only in test or mock mode, or with COVERAGE=1.
//
// A plain run of your own server has none of these, which is why you can read `routes/index.js` without them.
import express, { Router } from 'express'
import { loadContract } from './contract.js'
import { createCoverage } from './coverage.js'
import { docsRoutes, mockBehaviour, openapiRoutes } from './mock.js'
import { notFound } from './errors.js'
import { testSupportRoutes } from './test-support/routes.js'

/** Two routers for `createApp`: `docs` (mounted at the root) and `api` (mounted at /api, before the real routes). */
export function devTools(ctx) {
  const { config } = ctx
  const docs = Router()
  const api = Router()

  const contract = config.mockMode ? loadContract() : null
  if (config.coverageOpen) {
    ctx.coverage = createCoverage(contract?.paths)
    api.use(ctx.coverage.middleware)
    api.get('/__coverage', (req, res) => res.json(ctx.coverage.snapshot()))
  }

  if (config.mockMode) {
    api.use(mockBehaviour(config))
    api.use(openapiRoutes(contract))
    docs.use(docsRoutes())
  }

  if (config.hooksOpen) {
    api.use(testSupportRoutes(ctx, express.json()))
  } else {
    api.all('/__{*rest}', () => {
      throw notFound()
    })
  }

  return { docs, api }
}
