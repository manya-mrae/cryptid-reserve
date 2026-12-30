// The fixed weather of the mock, picked with MOCK_WEATHER. The default is clear, 15 C (warmth is met).
const MOCK_WEATHER = {
  clear: { condition: 'clear', temperatureC: 15, windMs: 2 },
  overcast: { condition: 'overcast', temperatureC: 10, windMs: 4 },
  mist: { condition: 'mist', temperatureC: 6, windMs: 1 },
  rain: { condition: 'rain', temperatureC: 8, windMs: 5 },
  snow: { condition: 'snow', temperatureC: -3, windMs: 3 },
}

function readNumber(env, name, min, max) {
  const value = Number(env[name] ?? 0)
  if (!Number.isFinite(value) || value < min || value > max) {
    fail(`${name} must be a number from ${min} to ${max}, got "${env[name]}"`)
  }
  return value
}

function fail(message) {
  throw new Error(`Configuration error: ${message}`)
}

/** The mock's database: the same MongoDB as MONGODB_URI, but the database cryptid_mock. */
function mockUri(uri = 'mongodb://127.0.0.1:27017') {
  const url = new URL(uri)
  url.pathname = '/cryptid_mock'
  return url.href
}

function readPort(name, fallback) {
  const raw = process.env[name] ?? String(fallback)
  const port = Number(raw)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail(`${name} must be a port number (1-65535), got "${raw}"`)
  }
  return port
}

/** HUB_URL and HUB_TOKEN go together: both connect to the hub, none leaves it off. */
function readHub(env) {
  const names = ['HUB_URL', 'HUB_TOKEN']
  const missing = names.filter((name) => !env[name])
  if (missing.length === names.length) {
    return null
  }
  if (missing.length > 0) {
    fail(`${missing.join(' and ')} must be set too (HUB_URL and HUB_TOKEN go together)`)
  }
  try {
    new URL(env.HUB_URL)
  } catch {
    fail(`HUB_URL must be an address such as http://127.0.0.1:4100, got "${env.HUB_URL}"`)
  }
  return {
    url: env.HUB_URL.replace(/\/+$/, ''),
    token: env.HUB_TOKEN,
  }
}

export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV ?? 'development'
  const testMode = env.TEST_MODE === '1'

  const mockMode = env.MOCK_MODE === '1'
  if (testMode && mockMode) {
    fail('TEST_MODE=1 and MOCK_MODE=1 exclude each other (frozen clock against real time)')
  }
  if ((testMode || mockMode) && nodeEnv === 'production') {
    fail(
      'TEST_MODE=1 and MOCK_MODE=1 are not allowed when NODE_ENV=production (the test hooks wipe the database)'
    )
  }
  const mockWeather = env.MOCK_WEATHER ?? 'clear'
  if (!Object.hasOwn(MOCK_WEATHER, mockWeather)) {
    fail(
      `MOCK_WEATHER must be one of ${Object.keys(MOCK_WEATHER).join(', ')}, got "${mockWeather}"`
    )
  }

  const jwtSecret = env.JWT_SECRET ?? (nodeEnv === 'production' ? '' : 'dev-secret-change-me')
  if (!jwtSecret) {
    fail('JWT_SECRET must be set in production')
  }

  const registration = env.REGISTRATION ?? 'open'
  if (!['open', 'closed'].includes(registration)) {
    fail(`REGISTRATION must be open or closed, got "${registration}"`)
  }

  return {
    nodeEnv,
    testMode,
    mockMode,
    hooksOpen: testMode || mockMode,
    // GET /__coverage: the mock and test servers, or any server started with COVERAGE=1.
    coverageOpen: testMode || mockMode || env.COVERAGE === '1',
    fixedWeather: MOCK_WEATHER[mockWeather],
    mockDelayMs: readNumber(env, 'MOCK_DELAY', 0, 10_000),
    mockFail: readNumber(env, 'MOCK_FAIL', 0, 1),
    port: readPort('API_PORT', 3000),
    mongodbUri: mockMode
      ? (env.MOCK_MONGODB_URI ?? mockUri(env.MONGODB_URI)) // the mock keeps its own data apart from your server's
      : (env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/cryptid_reference'),
    jwtSecret,
    // REGISTRATION=closed: POST /auth/register answers 403 (issue 10-15); logging in still works.
    registrationOpen: registration === 'open',
    // 'fixed' = the same fair weather always (weeks 4-5, the mock, TEST_MODE); 'smhi' = SMHI's forecast.
    weatherSource: testMode ? 'fixed' : (env.WEATHER_SOURCE ?? 'fixed'),
    smhiUrl: env.SMHI_URL ?? 'https://opendata-download-metfcst.smhi.se',
    smhiTimeoutMs: 5000, // how long SMHI gets to answer; the tests give it less
    // null when the hub is not configured: the server then has no hub features at all.
    hub: readHub(env),
    // MOCK_FEATURES=hub: the mock starts a small stand-in for the hub and connects to it (see mock.js).
    mockHub: env.MOCK_MODE === '1' && (env.MOCK_FEATURES ?? '').split(',').includes('hub'),
    logLevel: env.LOG_LEVEL ?? 'info',
    // The release that runs, from VERSION: the deploy job of 10-10 writes the tag there. 1.0.0 without it.
    version: env.VERSION ?? '1.0.0',
  }
}
