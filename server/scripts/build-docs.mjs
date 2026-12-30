// npm run docs [out.html]: one HTML file with the API documentation (Swagger UI and the contract inside it).
// It needs no server and no internet, so it can be opened from disk, mailed or put on the course site.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { loadContract } from '../src/contract.js'

const require = createRequire(import.meta.url)
const ui = require('swagger-ui-dist').getAbsoluteFSPath()
const out = resolve(process.argv[2] ?? 'dist/api-docs.html')

const contract = loadContract()
if (!contract) {
  console.error(
    'Could not read the contract. Set CONTRACT_DIR to the folder that holds openapi.yaml.'
  )
  process.exit(1)
}

// A "</script>" inside inlined text would end the script early.
const safe = (text) => text.replaceAll('</script', '<\\/script')
const file = (name) => safe(readFileSync(`${ui}/${name}`, 'utf8'))

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cryptid Reserve API</title>
  <style>${file('swagger-ui.css')}</style>
</head>
<body>
  <div id="ui"></div>
  <script>${file('swagger-ui-bundle.js')}</script>
  <script>
    SwaggerUIBundle({
      dom_id: '#ui',
      spec: ${safe(JSON.stringify(contract.json))},
      supportedSubmitMethods: [],
      deepLinking: true,
    })
  </script>
</body>
</html>
`

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, html)
console.log(`Wrote ${out} (${Math.round(html.length / 1024)} kB)`)
