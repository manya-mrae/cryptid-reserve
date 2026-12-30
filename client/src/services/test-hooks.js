import * as http from './http.js'

// Only exist when the server runs with TEST_MODE (see GET /info testMode).
export const advanceClock = (advanceMinutes) => http.post('/__time', { advanceMinutes })
export const reset = (seed) => http.post('/__reset', { seed })
