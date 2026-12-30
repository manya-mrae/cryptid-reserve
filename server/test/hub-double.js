import { HttpError, hubUnavailable } from '../src/errors.js'

/**
 * A stand-in for the hub in the tests of the wilderness routes: give it to `startApp({ hub })` in place of the hub
 * client. It never calls the real hub. It answers per call, remembers every call, and can be down:
 *
 *   hub.answers['POST /wilderness'] = ...   what the hub answers to that call: a value is returned, an HttpError is
 *                                           thrown as the hub client does, and a function is called first
 *   hub.down = true                         every call fails as when the hub does not answer (503 hub_unavailable)
 *   hub.calls()                             the calls your server made, in order, such as ['GET /wilderness']
 *   hub.askedFor('POST /wilderness')        that call: { call, body, retry }, or undefined if it was not made
 *   hub.reset()                             back to the answers below, no calls, not down (in beforeEach)
 *
 * The wilderness has two creatures: 1 Fjord, an ordinary näcken that can be caught, and 5 Glimmer, a rare one that
 * can only be spotted.
 */
export function createHubDouble() {
  const hub = {
    asked: [],
    answers: {},
    down: false,

    async request(method, path, body, options = {}) {
      hub.asked.push({ call: `${method} ${path}`, body, retry: options.retry ?? method === 'GET' })
      if (hub.down) {
        throw hubUnavailable()
      }
      let answer = hub.answers[`${method} ${path}`]
      if (typeof answer === 'function') {
        answer = await answer()
      }
      if (answer instanceof HttpError) {
        throw answer
      }
      return answer
    },

    calls: () => hub.asked.map((a) => a.call),
    askedFor: (call) => hub.asked.find((a) => a.call === call),

    reset() {
      hub.asked = []
      hub.down = false
      hub.answers = {
        'GET /wilderness': {
          creatures: [
            { id: 1, name: 'Fjord', speciesId: 'nacken', catchable: true },
            { id: 5, name: 'Glimmer', speciesId: 'stjarnuggla', catchable: false },
          ],
        },
        'POST /wilderness': { wildId: 12 },
        'POST /wilderness/1/catch': {
          speciesId: 'nacken',
          strength: 30,
          bornAt: '2026-10-01T12:00:00Z',
        },
        'POST /wilderness/5/spot': {
          speciesId: 'stjarnuggla',
          near: 'Lake Vättern',
          at: '2026-10-10T11:00:00Z',
          new: true,
        },
        'POST /wilderness/2/spot': new HttpError(
          422,
          'not_spottable',
          'Only the rare ones can be spotted.'
        ),
      }
    },
  }
  hub.reset()
  return hub
}
