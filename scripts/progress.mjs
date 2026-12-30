// npm run progress [filter ...]: weeks 01-03 are the client's issues, weeks 04 and later the server's.
// With no filter both are shown. A filter is an issue (04-30) or a week (04).
import { spawnSync } from 'node:child_process'

const filters = process.argv.slice(2)
const isClient = (f) => Number(f.slice(0, 2)) <= 3
const runs = []
if (filters.length === 0) {
  runs.push(['client', []], ['server', []])
} else {
  const client = filters.filter(isClient)
  const server = filters.filter((f) => !isClient(f))
  if (client.length > 0) runs.push(['client', client])
  if (server.length > 0) runs.push(['server', server])
}
let code = 0
for (const [workspace, args] of runs) {
  if (runs.length > 1) console.log(`\n== ${workspace}`)
  const run = spawnSync('npm', ['run', 'progress', '--silent', '-w', workspace, '--', ...args], {
    stdio: 'inherit',
  })
  code = code || (run.status ?? 1)
}
process.exit(code)
