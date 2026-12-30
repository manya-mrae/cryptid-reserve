// Extras that only the mock has (MOCK_MODE=1): API docs (/docs, /api/openapi.*), artificial delay and random failures.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { createRequire } from 'node:module'
import express, { Router } from 'express'
import { contractDir } from './contract.js'

const require = createRequire(import.meta.url)

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Cryptid Reserve API</title>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/docs/ui/swagger-ui.css">
</head>
<body>
  <div id="ui"></div>
  <script src="/docs/ui/swagger-ui-bundle.js"></script>
  <script src="/docs/ui/swagger-ui-standalone-preset.js"></script>
  <script>
    SwaggerUIBundle({
      dom_id: '#ui',
      presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
      layout: 'StandaloneLayout', // the dropdown for several definitions needs this layout
      urls: [
        { name: 'API', url: '/docs/openapi.yaml' },
        { name: 'Test and mock helpers', url: '/docs/test-support.yaml' },
        { name: 'The hub (called by your server, not from here)', url: '/docs/hub.yaml' },
      ],
      deepLinking: true,
    })
  </script>
</body>
</html>`

// The contract as a web page, served from files so it works without internet. "Try it out" works because the page
// and the API share one address, so the login cookie follows along.
export function docsRoutes() {
  const router = Router()
  router.get(['/docs', '/docs/'], (req, res) => res.type('html').send(page))
  router.use('/docs/ui', express.static(require('swagger-ui-dist').getAbsoluteFSPath()))
  router.get('/docs/:file', (req, res, next) => {
    if (!['openapi.yaml', 'test-support.yaml', 'hub.yaml'].includes(req.params.file)) {
      return next()
    }
    res.type('text/yaml').sendFile(`${contractDir}/${req.params.file}`)
  })
  return router
}

/** The contract as files under /api, for the client's API page: /openapi.yaml as written, /openapi.json parsed once. */
export function openapiRoutes(contract) {
  const router = Router()
  router.get('/openapi.yaml', (req, res, next) =>
    contract ? res.type('text/yaml').send(contract.yaml) : next()
  )
  router.get('/openapi.json', (req, res, next) => (contract ? res.json(contract.json) : next()))
  return router
}

/** MOCK_DELAY (ms) slows every API call; MOCK_FAIL (0-1) is the share that answers 503. The /__ helpers, /health and /info are spared. */
export function mockBehaviour({ mockDelayMs, mockFail }) {
  return async (req, res, next) => {
    if (req.path.startsWith('/__') || req.path === '/health' || req.path === '/info') {
      return next()
    }
    if (mockDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, mockDelayMs))
    }
    if (Math.random() < mockFail) {
      return res
        .status(503)
        .json({ error: { code: 'unavailable', message: 'Failure made up by MOCK_FAIL.' } })
    }
    next()
  }
}

/**
 * MOCK_FEATURES=hub: start the real hub (the hub repo) as a child process in TEST_MODE, on a free port and with a
 * database of its own next to ours, and give back the settings that connect to it. The hub starts with its five
 * fixed creatures. Needs the hub cloned next to the teacher repo (or HUB_DIR) with `npm install` done; a student's mock
 * gets a real hub address instead.
 */
export async function startMockHub(log, config) {
  const hubDir = process.env.HUB_DIR ?? new URL('../../../../../hub/', import.meta.url)
  const port = await freePort()
  const mongodbUri = new URL(config.mongodbUri)
  mongodbUri.pathname = '/cryptid_mock_hub'
  const child = spawn('node', ['src/index.js'], {
    cwd: hubDir,
    env: {
      ...process.env,
      TEST_MODE: '1',
      HUB_PORT: String(port),
      MONGODB_URI: mongodbUri.href,
      KEYS_FILE: 'keys/keys.test.json',
      LOG_LEVEL: 'warn',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  process.on('exit', () => child.kill('SIGTERM'))
  const url = `http://127.0.0.1:${port}`
  const call = (path, body) =>
    fetch(`${url}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) {
      throw new Error(
        'MOCK_FEATURES=hub: the hub did not start (is MongoDB up, and is the hub cloned with npm install done?)'
      )
    }
    try {
      if ((await fetch(`${url}/hub/v1/health`)).ok) {
        await call('/__reset', { fixture: true })
        log.warn(
          { url },
          'MOCK_FEATURES=hub: the real hub runs in TEST_MODE with a fixed wilderness'
        )
        return { url, token: 'mock-token' }
      }
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  child.kill('SIGTERM')
  throw new Error('MOCK_FEATURES=hub: the hub did not become healthy.')
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.on('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}
