// Serves public/ and src/ and proxies /api to the server (the mock or the student's own). No CORS needed.
// The contract is read from the repository, so it works against any server, not only the mock: /api/openapi.json for
// the API page, and /docs, the full reference (Swagger UI), from files so it works without internet. "Try it out" works
// because the page and the API share one address, so the login cookie follows along.
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

const root = fileURLToPath(new URL('.', import.meta.url))
const port = Number(process.env.CLIENT_PORT ?? 5173)
const api = new URL(process.env.API_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? 3000}`)
const contractDir = join(root, '..', 'server', 'contract')
const swaggerDir = createRequire(import.meta.url)('swagger-ui-dist').getAbsoluteFSPath()

const docsPage = `<!doctype html>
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

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.yaml': 'text/yaml; charset=utf-8',
  '.map': 'application/json',
}

function proxy(req, res) {
  const upstream = request(
    {
      hostname: api.hostname,
      port: api.port,
      path: req.url,
      method: req.method,
      headers: req.headers,
    },
    (reply) => {
      res.writeHead(reply.statusCode, reply.headers)
      reply.pipe(res)
    }
  )
  upstream.on('error', () => {
    res.writeHead(502, { 'content-type': 'application/json' })
    res.end(
      JSON.stringify({
        error: {
          code: 'server_down',
          message: `The server at ${api.origin} does not answer. Start it (npm run api, or npm run mock).`,
        },
      })
    )
  })
  req.pipe(upstream)
}

async function serveContract(res) {
  try {
    const spec = parse(await readFile(join(contractDir, 'openapi.yaml'), 'utf8'))
    res.writeHead(200, { 'content-type': types['.json'] })
    res.end(JSON.stringify(spec))
  } catch {
    res.writeHead(404).end('Not found')
  }
}

async function serveFile(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const clean = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '')
  if (clean === '/docs' || clean === '/docs/') {
    res.writeHead(200, { 'content-type': types['.html'] })
    return res.end(docsPage)
  }
  const wanted = clean === '/' ? '/index.html' : clean
  // /node_modules/: Lit is loaded from there (see the import map in index.html). With npm workspaces the
  // packages can sit in the repository's own node_modules, one level up.
  const candidates = clean.startsWith('/src/')
    ? [join(root, clean)]
    : clean.startsWith('/docs/ui/')
      ? [join(swaggerDir, clean.slice('/docs/ui/'.length))]
      : ['/docs/openapi.yaml', '/docs/test-support.yaml', '/docs/hub.yaml'].includes(clean)
        ? [join(contractDir, clean.slice('/docs/'.length))]
        : clean.startsWith('/node_modules/')
          ? [join(root, clean), join(root, '..', clean)]
          : [join(root, 'public', wanted)]
  for (const file of candidates) {
    const info = await stat(file).catch(() => null)
    if (info?.isFile()) {
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
      return createReadStream(file).pipe(res)
    }
  }
  res.writeHead(404).end('Not found')
}

createServer((req, res) => {
  if (req.url === '/api/openapi.json') return serveContract(res)
  if (req.url.startsWith('/api/')) return proxy(req, res)
  serveFile(req, res)
}).listen(port, () => console.log(`Client on http://localhost:${port}  (API: ${api.origin})`))
