import * as http from './http.js'

// Everything the browser asks of the hub goes through our own server (it holds the hub's token).
export const atlas = () => http.get('/atlas')
export const leaderboard = () => http.get('/leaderboard') // 404 until issue 06-40
export const events = (since = 0) => http.get(`/events?since=${since}&limit=50`)
export const wilderness = () => http.get('/wilderness')
export const catchWild = (wildId, habitatId, name) =>
  http.post(`/wilderness/${wildId}/catch`, name ? { habitatId, name } : { habitatId })
export const spot = (wildId) => http.post(`/wilderness/${wildId}/spot`)
export const letOut = (creatureId) => http.post('/wilderness', { creatureId })
export const trophies = () => http.get('/trophies') // kept by our own server, works when the hub is down
