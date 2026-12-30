import pino from 'pino'
import { createClock } from './clock.js'
import { loadConfig } from './config.js'
import { connectDb, copyDb } from './db.js'
import { createHubClient } from './hub/client.js'
import { startPinging } from './hub/ping.js'
import { startMockHub } from './mock.js'
import { createWeatherService } from './weather/service.js'
import { resetState } from './reset.js'
import { seed } from './seed.js'
import { createApp } from './server.js'

// Start-up: config, database, then the app. The checks that can fail come first, so a bad setup is
// reported clearly before the server listens.

// The features of the contract, as listed by GET /info. Keep them all, also the optional ones you skip: their tests then
// fail, and npm run progress shows them as not done.
const FEATURES = [
  'auth',
  'reserve',
  'relocate',
  'catalog',
  'habitats',
  'habitat-rename',
  'creatures',
  'move',
  'weather',
]

let config
try {
  config = loadConfig()
} catch (error) {
  console.error(error.message)
  process.exit(1)
}

const log = pino({ level: config.logLevel })
if (config.mockHub && !config.hub) {
  config.hub = await startMockHub(log, config)
}
const { client, db: ownDb } = await connectDb(config.mongodbUri, log).catch((error) => {
  log.fatal({ err: error.message }, 'Giving up on the database')
  process.exit(1)
})

// TEST_MODE works on a copy of your database, made again at every start, so the test hooks never touch your own data.
const db = config.testMode ? client.db(`${ownDb.databaseName}_test`) : ownDb
if (config.testMode) {
  await copyDb(ownDb, db)
}

// In TEST_MODE the clock stands still at the time the server started, until /__time moves it or /__reset sets it.
const clock = createClock({ frozen: config.testMode, start: new Date() })
const ctx = {
  config,
  db,
  log,
  clock,
  features: config.hub ? [...FEATURES, 'hub', 'wilderness'] : FEATURES,
  hub: config.hub && createHubClient({ hub: config.hub, log }),
  getWeather: createWeatherService({ config, log, clock }),
  // Sessions carry this number; /__reset raises it, so that earlier sessions stop working.
  tokenGeneration: 0,
}

if (config.mockMode) {
  await resetState(ctx, 'demo')
  log.warn('MOCK_MODE is on: demo data, open test hooks, real time')
} else if (
  config.nodeEnv !== 'production' &&
  (await db.collection('users').countDocuments()) === 0
) {
  await seed(db)
  log.info('Empty database, seeded the user "owner"')
}
if (config.testMode) {
  log.warn(
    `TEST_MODE is on: the test hooks are open, and the server works on ${db.databaseName}, a fresh copy of your database`
  )
}

const pinging = ctx.hub && startPinging(ctx)

const server = createApp(ctx).listen(config.port, () => {
  log.info({ port: config.port }, 'Cryptid Reserve server listening')
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    log.fatal(`Port ${config.port} is already in use. Set API_PORT to another port.`)
  } else {
    log.fatal({ err: error }, 'Server error')
  }
  process.exit(1)
})

async function shutdown(signal) {
  log.info({ signal }, 'Shutting down')
  pinging?.stop()
  server.close(async () => {
    await client.close()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 5000).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
